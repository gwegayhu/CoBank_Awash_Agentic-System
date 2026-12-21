import { GoogleGenAI } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | null = null;

function getAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    cachedClient = null;
    cachedKey = null;
    return null;
  }
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = key;
  }
  return cachedClient;
}

/**
 * Removes markdown asterisks (*, **), hash headings (#, ##, ###), and raw backticks
 * while preserving clean readable headings, numbered lines, and bullet characters.
 */
export function stripMarkdownSymbols(raw: string): string {
  if (!raw) return '';
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const cleaned = lines.map((line) => {
    let out = line;

    // Convert markdown headings (# Heading) to clean standalone heading text
    const headingMatch = out.match(/^\s*#{1,6}\s+(.*)$/);
    if (headingMatch) {
      out = headingMatch[1].trim();
    }

    // Convert markdown bullet markers (* item or - item) to clean bullet dot
    out = out.replace(/^(\s*)[*-]\s+/, '$1• ');

    // Remove bold/italic asterisks and underscores wrapping text
    out = out.replace(/\*\*\*([^*]+)\*\*\*/g, '$1');
    out = out.replace(/\*\*([^*]+)\*\*/g, '$1');
    out = out.replace(/\*([^*]+)\*/g, '$1');
    out = out.replace(/__([^_]+)__/g, '$1');

    // Remove inline code backticks and stray fence lines
    if (/^\s*```/.test(out)) return '';
    out = out.replace(/`([^`]*)`/g, '$1');

    // Strip any remaining literal asterisks or hash symbols
    out = out.replace(/\*/g, '').replace(/#/g, '');

    return out.trimEnd();
  });

  return cleaned.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function runAgentPrompt(options: {
  systemInstruction: string;
  userPrompt: string;
  thinkingLevel?: 'minimal' | 'low' | 'medium';
}): Promise<string> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment. Add it in Settings > Secrets and restart the server.');
  }

  const formattingRule =
    '\nFORMATTING RULE: Never output markdown asterisks (* or **), hash symbols (# or ## or ###), or code fences. Use plain Title Case section headings on their own line, numbered items (1., 2.), and the bullet symbol (•) for lists.';

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: options.userPrompt,
    system_instruction: `${options.systemInstruction}${formattingRule}`,
    generation_config: {
      thinking_level: options.thinkingLevel ?? 'low',
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI model returned an empty response.');
  }
  return stripMarkdownSymbols(text);
}

/**
 * Deterministic normalized local 256-dimensional n-gram TF embedding fallback
 * used when remote Gemini embeddings are unavailable.
 */
export const LOCAL_EMBED_DIMS = 256;

export function buildLocalEmbedding(text: string): number[] {
  const vec = new Array<number>(LOCAL_EMBED_DIMS).fill(0);
  const tokens = text
    .toLowerCase()
    .split(/[^a-z0-9\u1200-\u137f]+/)
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) return vec;

  const hashToken = (token: string, seed: number) => {
    let h = seed >>> 0;
    for (let i = 0; i < token.length; i++) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  };

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const h1 = hashToken(t, 2166136261);
    const idx1 = h1 % LOCAL_EMBED_DIMS;
    const sign1 = (h1 & 1) === 0 ? 1 : -1;
    vec[idx1] += sign1 * (t.length >= 5 ? 1.4 : 1.0);

    // Bigram feature for semantic phrasing
    if (i < tokens.length - 1) {
      const bi = `${t}_${tokens[i + 1]}`;
      const h2 = hashToken(bi, 2166136261 ^ 0x9e3779b9);
      const idx2 = h2 % LOCAL_EMBED_DIMS;
      const sign2 = (h2 & 1) === 0 ? 1 : -1;
      vec[idx2] += sign2 * 0.7;
    }

    // Character trigram for morphological / multilingual overlap
    if (t.length >= 4) {
      for (let j = 0; j <= t.length - 3; j++) {
        const tri = t.slice(j, j + 3);
        const h3 = hashToken(tri, 2166136261 ^ 0x85ebca6b);
        vec[h3 % LOCAL_EMBED_DIMS] += ((h3 & 1) === 0 ? 1 : -1) * 0.25;
      }
    }
  }

  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < vec.length; i++) vec[i] = Number((vec[i] / norm).toFixed(6));
  }
  return vec;
}

export async function embedTexts(
  texts: string[],
  allowRemote = true
): Promise<{ vectors: number[][]; model: string; dims: number }> {
  if (!texts.length) {
    return { vectors: [], model: 'local-tfidf-256', dims: LOCAL_EMBED_DIMS };
  }

  const ai = allowRemote ? getAiClient() : null;
  if (ai) {
    try {
      const allVectors: number[][] = [];
      const BATCH_SIZE = 16;
      for (let i = 0; i < texts.length; i += BATCH_SIZE) {
        const batch = texts.slice(i, i + BATCH_SIZE).map((t) => t.slice(0, 4000));
        const result = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: batch,
        });
        const embeddings = result.embeddings ?? [];
        if (embeddings.length !== batch.length || !embeddings[0]?.values?.length) {
          throw new Error('Incomplete embeddings returned.');
        }
        for (const emb of embeddings) {
          const vals = emb.values ?? [];
          allVectors.push(vals.map((v) => Number(v.toFixed(6))));
        }
      }
      if (allVectors.length === texts.length && allVectors[0]?.length > 0) {
        return {
          vectors: allVectors,
          model: 'gemini-embedding-2',
          dims: allVectors[0].length,
        };
      }
    } catch (err) {
      console.warn('[embeddings] Falling back to local-tfidf-256 vectorization:', err instanceof Error ? err.message : err);
    }
  }

  const localVectors = texts.map((t) => buildLocalEmbedding(t));
  return {
    vectors: localVectors,
    model: 'local-tfidf-256',
    dims: LOCAL_EMBED_DIMS,
  };
}

export function classifyAgentsForQuery(query: string): {
  agents: string[];
  domainLabel: string;
} {
  const q = query.toLowerCase();
  const agents = new Set<string>(['Central Banking Orchestrator']);
  let domainLabel = 'Strategic Intelligence';

  if (/recon|exception|ethswitch|rtgs|cbe birr|match|settlement|transaction/.test(q)) {
    agents.add('Reconciliation Agent');
    agents.add('Exception Investigator');
    domainLabel = 'Operations Intelligence';
  }
  if (/branch|profit|revenue|expense|budget|cost|roe|margin|quarter/.test(q)) {
    agents.add('Profitability Agent');
    agents.add('Financial & Credit Lead');
    domainLabel = 'Financial Intelligence';
  }
  if (/fraud|aml|wire|shell|bluestone|suspicious|graph|sar|str/.test(q)) {
    agents.add('Fraud Network Agent');
    agents.add('Risk & Fraud Lead');
    domainLabel = 'Fraud & Financial Crime';
  }
  if (/liquid|treasury|cash|fx|jpy|eur|usd|nostro|sweep|lcr|nsfr/.test(q)) {
    agents.add('Liquidity & FX Agent');
    domainLabel = 'Treasury Intelligence';
  }
  if (/loan|credit|npl|dti|borrower|collateral|default|stage/.test(q)) {
    agents.add('Credit Assessment Agent');
    domainLabel = 'Credit Intelligence';
  }
  if (/policy|directive|nbe|compliance|sop|manual|regulation|audit|document|upload/.test(q)) {
    agents.add('Policy RAG Agent');
    agents.add('NBE Directive Agent');
    domainLabel = 'Knowledge & Compliance';
  }
  if (/risk|exposure|rating|stress|heat/.test(q)) {
    agents.add('Risk & Fraud Lead');
    domainLabel = 'Risk Intelligence';
  }

  if (agents.size === 1) {
    agents.add('Profitability Agent');
    agents.add('Policy RAG Agent');
  }

  return { agents: Array.from(agents), domainLabel };
}
