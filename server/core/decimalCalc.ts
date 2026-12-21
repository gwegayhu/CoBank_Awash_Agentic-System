/**
 * Deterministic Financial Calculation Library (Volume 0 Section 4.3)
 * Uses exact BigInt scaled decimal arithmetic (no float drift in money paths).
 */

const SCALE = 10_000n; // 4 decimal places internal precision

export interface CalcResult {
  value: string;
  formula_text: string;
  inputs_used: Record<string, string>;
  warnings: string[];
}

export function toScaled(input: string | number): bigint {
  const s = String(input).trim().replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(s)) {
    throw new Error(`Invalid decimal input: ${input}`);
  }
  const neg = s.startsWith('-');
  const abs = neg ? s.slice(1) : s;
  const [intPart, fracPart = ''] = abs.split('.');
  const frac = (fracPart + '0000').slice(0, 4);
  const raw = BigInt(intPart) * SCALE + BigInt(frac);
  return neg ? -raw : raw;
}

export function fromScaled(val: bigint, decimals = 2): string {
  const neg = val < 0n;
  const abs = neg ? -val : val;
  const factor = 10n ** BigInt(4 - decimals);
  // Banker's rounding (round half to even)
  const q = abs / factor;
  const rem = abs % factor;
  const half = factor / 2n;
  let rounded = q;
  if (rem > half || (rem === half && q % 2n === 1n)) {
    rounded = q + 1n;
  }
  const div = 10n ** BigInt(decimals);
  const intPart = rounded / div;
  const fracPart = (rounded % div).toString().padStart(decimals, '0');
  return `${neg ? '-' : ''}${intPart.toString()}.${fracPart}`;
}

export function addMoney(a: string, b: string): string {
  return fromScaled(toScaled(a) + toScaled(b), 2);
}

export function subMoney(a: string, b: string): string {
  return fromScaled(toScaled(a) - toScaled(b), 2);
}

export function sumMoney(values: (string | number)[]): string {
  let total = 0n;
  for (const v of values) total += toScaled(v);
  return fromScaled(total, 2);
}

export function divideExact(num: string | number, den: string | number, decimals = 2): string {
  const n = toScaled(num);
  const d = toScaled(den);
  if (d === 0n) throw new Error('Division by zero');
  const scaled = (n * SCALE) / d;
  return fromScaled(scaled, decimals);
}

export function ratioLiquidity(currentAssets: string | number, currentLiabilities: string | number, inventory: string | number = 0): {
  current_ratio: CalcResult;
  quick_ratio: CalcResult;
} {
  const ca = toScaled(currentAssets);
  const cl = toScaled(currentLiabilities);
  const inv = toScaled(inventory);
  if (cl <= 0n) {
    return {
      current_ratio: { value: 'N/A', formula_text: 'Current Assets / Current Liabilities', inputs_used: { currentAssets: String(currentAssets), currentLiabilities: String(currentLiabilities) }, warnings: ['Zero or negative current liabilities'] },
      quick_ratio: { value: 'N/A', formula_text: '(Current Assets - Inventory) / Current Liabilities', inputs_used: { currentAssets: String(currentAssets), inventory: String(inventory), currentLiabilities: String(currentLiabilities) }, warnings: ['Zero or negative current liabilities'] },
    };
  }
  return {
    current_ratio: {
      value: fromScaled((ca * SCALE) / cl, 2),
      formula_text: 'Current Assets / Current Liabilities',
      inputs_used: { currentAssets: fromScaled(ca), currentLiabilities: fromScaled(cl) },
      warnings: [],
    },
    quick_ratio: {
      value: fromScaled(((ca - inv) * SCALE) / cl, 2),
      formula_text: '(Current Assets - Inventory) / Current Liabilities',
      inputs_used: { currentAssets: fromScaled(ca), inventory: fromScaled(inv), currentLiabilities: fromScaled(cl) },
      warnings: [],
    },
  };
}

export function calcDscr(ebitda: string | number, debtService: string | number): CalcResult {
  const e = toScaled(ebitda);
  const ds = toScaled(debtService);
  if (ds <= 0n) {
    return { value: 'N/A', formula_text: 'EBITDA / Annual Debt Service', inputs_used: { ebitda: String(ebitda), debtService: String(debtService) }, warnings: ['Zero debt service'] };
  }
  return {
    value: fromScaled((e * SCALE) / ds, 2),
    formula_text: 'EBITDA / Annual Debt Service',
    inputs_used: { ebitda: fromScaled(e), debtService: fromScaled(ds) },
    warnings: e < 0n ? ['Negative EBITDA'] : [],
  };
}

export function calcDebtToEquity(totalDebt: string | number, totalEquity: string | number): CalcResult {
  const d = toScaled(totalDebt);
  const eq = toScaled(totalEquity);
  if (eq <= 0n) {
    return { value: 'N/A', formula_text: 'Total Debt / Total Equity', inputs_used: { totalDebt: String(totalDebt), totalEquity: String(totalEquity) }, warnings: ['Zero or negative equity'] };
  }
  return {
    value: fromScaled((d * SCALE) / eq, 2),
    formula_text: 'Total Debt / Total Equity',
    inputs_used: { totalDebt: fromScaled(d), totalEquity: fromScaled(eq) },
    warnings: [],
  };
}

export function calcDebtToEbitda(totalDebt: string | number, ebitda: string | number): CalcResult {
  const d = toScaled(totalDebt);
  const e = toScaled(ebitda);
  if (e <= 0n) {
    return { value: 'N/A', formula_text: 'Total Debt / EBITDA', inputs_used: { totalDebt: String(totalDebt), ebitda: String(ebitda) }, warnings: ['Zero or negative EBITDA'] };
  }
  return {
    value: fromScaled((d * SCALE) / e, 2),
    formula_text: 'Total Debt / EBITDA',
    inputs_used: { totalDebt: fromScaled(d), ebitda: fromScaled(e) },
    warnings: [],
  };
}

export function calcLtv(loanAmount: string | number, collateralValue: string | number): CalcResult {
  const l = toScaled(loanAmount);
  const c = toScaled(collateralValue);
  if (c <= 0n) {
    return { value: 'N/A', formula_text: '(Loan Amount / Collateral Value) × 100', inputs_used: { loanAmount: String(loanAmount), collateralValue: String(collateralValue) }, warnings: ['Zero collateral value'] };
  }
  const pct = (l * SCALE * 100n) / c;
  return {
    value: fromScaled(pct, 2),
    formula_text: '(Loan Amount / Collateral Value) × 100',
    inputs_used: { loanAmount: fromScaled(l), collateralValue: fromScaled(c) },
    warnings: [],
  };
}

export function calcCostToIncome(opex: string | number, operatingIncome: string | number): CalcResult {
  const o = toScaled(opex);
  const inc = toScaled(operatingIncome);
  if (inc <= 0n) {
    return { value: 'N/A', formula_text: '(Operating Expense / Operating Income) × 100', inputs_used: { opex: String(opex), operatingIncome: String(operatingIncome) }, warnings: ['Zero or negative income'] };
  }
  return {
    value: fromScaled((o * SCALE * 100n) / inc, 2),
    formula_text: '(Operating Expense / Operating Income) × 100',
    inputs_used: { opex: fromScaled(o), operatingIncome: fromScaled(inc) },
    warnings: [],
  };
}

export function calcHhiConcentration(sharesPct: number[]): CalcResult {
  const hhi = sharesPct.reduce((acc, s) => acc + s * s, 0);
  return {
    value: hhi.toFixed(0),
    formula_text: 'Σ (Share%²)',
    inputs_used: { segments: String(sharesPct.length) },
    warnings: hhi > 2500 ? ['High concentration (HHI > 2500)'] : [],
  };
}

/**
 * Levenshtein similarity & token-set ratio for Reconciliation Pass P2
 */
export function normalizeRef(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/\b(REF|TXN|ETB|USD|ESW|RTGS|CBB|T24)\b/g, '')
    .replace(/[^A-Z0-9]/g, '')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function tokenSetSimilarity(a: string, b: string): number {
  const na = normalizeRef(a);
  const nb = normalizeRef(b);
  if (!na && !nb) return 0;
  if (na === nb) return 100;
  const maxLen = Math.max(na.length, nb.length);
  const levScore = ((maxLen - levenshteinDistance(na, nb)) / maxLen) * 100;

  const setA = new Set(a.toUpperCase().split(/[^A-Z0-9]+/).filter((t) => t.length >= 2));
  const setB = new Set(b.toUpperCase().split(/[^A-Z0-9]+/).filter((t) => t.length >= 2));
  if (setA.size === 0 || setB.size === 0) return Math.round(levScore);
  let overlap = 0;
  for (const t of setA) if (setB.has(t)) overlap++;
  const jaccard = (overlap / (setA.size + setB.size - overlap)) * 100;
  return Math.round(Math.max(levScore, jaccard));
}

export function dispatchCalcByName(name: string, params: Record<string, string | number>): string | null {
  switch (name) {
    case 'sum_money':
      return sumMoney(Object.values(params));
    case 'add_money':
      return addMoney(String(params.a ?? 0), String(params.b ?? 0));
    case 'sub_money':
      return subMoney(String(params.a ?? 0), String(params.b ?? 0));
    case 'dscr':
      return calcDscr(params.ebitda ?? 0, params.debtService ?? 1).value;
    case 'ltv':
      return calcLtv(params.loanAmount ?? 0, params.collateralValue ?? 1).value;
    case 'debt_to_equity':
      return calcDebtToEquity(params.totalDebt ?? 0, params.totalEquity ?? 1).value;
    case 'debt_to_ebitda':
      return calcDebtToEbitda(params.totalDebt ?? 0, params.ebitda ?? 1).value;
    case 'cost_to_income':
      return calcCostToIncome(params.opex ?? 0, params.operatingIncome ?? 1).value;
    case 'token_similarity':
      return String(tokenSetSimilarity(String(params.a ?? ''), String(params.b ?? '')));
    default:
      return null;
  }
}
