import type { IFRRCategory, IFRRLanguage } from '../types/ifrr';

export interface IFRRCopy {
  stripTitle: string;
  businessLens: string;
  agentHealthLens: string;
  categories: Record<IFRRCategory, string>;
  empty: Record<IFRRCategory, string>;
  evaluated: string;
  dataAsOf: string;
  viewAll: string;
  whyAmISeeing: string;
  collapse: string;
  expand: string;
  refresh: string;
  chainSelected: string;
  clearChain: string;
  acknowledge: string;
  acknowledged: string;
  snooze: string;
  assign: string;
  createProposal: string;
  proposalCreated: string;
  useful: string;
  notUseful: string;
  evidenceTitle: string;
  chainTitle: string;
  timelineTitle: string;
  ruleTitle: string;
  noActiveItems: string;
  partialPrefix: string;
}

export const IFRR_LANGUAGES: { code: IFRRLanguage; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'am', label: 'አማ' },
  { code: 'om', label: 'OM' },
  { code: 'ti', label: 'ትግ' },
  { code: 'so', label: 'SO' },
];

export const IFRR_COPY: Record<IFRRLanguage, IFRRCopy> = {
  en: {
    stripTitle: 'Dynamic IFRR',
    businessLens: 'Business',
    agentHealthLens: 'Agent health',
    categories: { insight: 'Insights', flag: 'Flags', risk: 'Risks', recommendation: 'Recommendations' },
    empty: {
      insight: 'No active insights',
      flag: 'No active flags',
      risk: 'No active risks',
      recommendation: 'No active recommendations',
    },
    evaluated: 'Evaluated',
    dataAsOf: 'data as of',
    viewAll: 'View all',
    whyAmISeeing: 'Why am I seeing this?',
    collapse: 'Collapse',
    expand: 'Expand',
    refresh: 'Refresh',
    chainSelected: 'Linked chain highlighted',
    clearChain: 'Clear',
    acknowledge: 'Acknowledge',
    acknowledged: 'Acknowledged',
    snooze: 'Snooze',
    assign: 'Assign',
    createProposal: 'Create proposal',
    proposalCreated: 'Proposal sent to maker-checker',
    useful: 'Useful',
    notUseful: 'Not useful',
    evidenceTitle: 'Evidence & Query Drill-through',
    chainTitle: 'Causal Chain (Flag → Risk → Recommendation)',
    timelineTitle: 'Lifecycle History',
    ruleTitle: 'Rule & Trigger Basis',
    noActiveItems: 'Quiet — no triggered items in this scope',
    partialPrefix: 'Partial feed',
  },
  am: {
    stripTitle: 'ተለዋዋጭ IFRR',
    businessLens: 'ቢዝነስ',
    agentHealthLens: 'የወኪል ጤና',
    categories: { insight: 'ግንዛቤዎች', flag: 'ምልክቶች', risk: 'ስጋቶች', recommendation: 'ምክሮች' },
    empty: {
      insight: 'ንቁ ግንዛቤዎች የሉም',
      flag: 'ንቁ ምልክቶች የሉም',
      risk: 'ንቁ ስጋቶች የሉም',
      recommendation: 'ንቁ ምክሮች የሉም',
    },
    evaluated: 'ተገምግሟል',
    dataAsOf: 'መረጃ እስከ',
    viewAll: 'ሁሉንም ይመልከቱ',
    whyAmISeeing: 'ለምን ይህን እያየሁ ነው?',
    collapse: 'አሳንስ',
    expand: 'ዘርጋ',
    refresh: 'አድስ',
    chainSelected: 'የተገናኘ ሰንሰለት ተመርጧል',
    clearChain: 'አጽዳ',
    acknowledge: 'እውቅና ስጥ',
    acknowledged: 'እውቅና ተሰጥቷል',
    snooze: 'አዘግይ',
    assign: 'መድብ',
    createProposal: 'ፕሮፖዛል ፍጠር',
    proposalCreated: 'ለማፅደቅ ተልኳል',
    useful: 'ጠቃሚ',
    notUseful: 'ጠቃሚ አይደለም',
    evidenceTitle: 'ማስረጃ እና የመጠይቅ ዝርዝር',
    chainTitle: 'የምክንያት ሰንሰለት',
    timelineTitle: 'ታሪክ',
    ruleTitle: 'ደንብ እና መነሻ',
    noActiveItems: 'በዚህ ወሰን የተቀሰቀሰ ነገር የለም',
    partialPrefix: 'ከፊል መረጃ',
  },
  om: {
    stripTitle: 'IFRR Jijjiiramaa',
    businessLens: 'Daladala',
    agentHealthLens: 'Fayyaa eejentii',
    categories: { insight: 'Hubannoo', flag: 'Mallattoolee', risk: 'Balaawwan', recommendation: 'Gorsaawwan' },
    empty: {
      insight: 'Hubannoon hin jiru',
      flag: 'Mallattoon hin jiru',
      risk: 'Balaan hin jiru',
      recommendation: 'Gorsi hin jiru',
    },
    evaluated: 'Madaalame',
    dataAsOf: 'ragaa haga',
    viewAll: 'Hunda ilaali',
    whyAmISeeing: 'Maaliif kana argaa jira?',
    collapse: 'Cufi',
    expand: 'Bani',
    refresh: 'Haaromsi',
    chainSelected: 'Hidhaan walqabate filatameera',
    clearChain: 'Haqi',
    acknowledge: 'Mirkaneeffadhu',
    acknowledged: 'Mirkaneeffameera',
    snooze: 'Tursiisi',
    assign: 'Ramadi',
    createProposal: 'Yaada uumi',
    proposalCreated: 'Mirkaneessaaf ergameera',
    useful: 'Faayidaa qaba',
    notUseful: 'Faayidaa hin qabu',
    evidenceTitle: 'Ragaa fi Gaaffii',
    chainTitle: 'Walqabinsa Sababaa',
    timelineTitle: 'Seenaa',
    ruleTitle: 'Seera fi Sababa',
    noActiveItems: 'Wanti kaʼe hin jiru',
    partialPrefix: 'Odeeffannoo gartokkee',
  },
  ti: {
    stripTitle: 'ተለዋዋጢ IFRR',
    businessLens: 'ንግዲ',
    agentHealthLens: 'ጥዕና ወኪል',
    categories: { insight: 'ርድኢታት', flag: 'ምልክታት', risk: 'ሓደጋታት', recommendation: 'ምኽርታት' },
    empty: {
      insight: 'ንጡፍ ርድኢት የለን',
      flag: 'ንጡፍ ምልክት የለን',
      risk: 'ንጡፍ ሓደጋ የለን',
      recommendation: 'ንጡፍ ምኽሪ የለን',
    },
    evaluated: 'ተገምጊሙ',
    dataAsOf: 'ሓበሬታ ክሳብ',
    viewAll: 'ኩሉ ርአ',
    whyAmISeeing: 'ስለምንታይ እዚ እርኢ ኣለኹ?',
    collapse: 'ዕጸው',
    expand: 'ዘርግሕ',
    refresh: 'ኣሐድስ',
    chainSelected: 'ዝተኣሳሰረ ሰንሰለት ተመሪጹ',
    clearChain: 'ኣጽሪ',
    acknowledge: 'ተቐበል',
    acknowledged: 'ተቐቢሉ',
    snooze: 'ኣደንጉይ',
    assign: 'መድብ',
    createProposal: 'እማመ ፍጠር',
    proposalCreated: 'ንምጽዳቕ ተላኢኹ',
    useful: 'ጠቓሚ',
    notUseful: 'ዘይጠቓሚ',
    evidenceTitle: 'መርትዖን ዝርዝር ሕቶን',
    chainTitle: 'ሰንሰለት ምኽንያት',
    timelineTitle: 'ታሪክ',
    ruleTitle: 'ሕግን መበገስን',
    noActiveItems: 'ኣብዚ ዓይነት ዝተላዕለ የለን',
    partialPrefix: 'ከፊል ሓበሬታ',
  },
  so: {
    stripTitle: 'IFRR Firfircoon',
    businessLens: 'Ganacsi',
    agentHealthLens: 'Caafimaadka wakiilka',
    categories: { insight: 'Aragtiyo', flag: 'Calaamado', risk: 'Khataro', recommendation: 'Talooyin' },
    empty: {
      insight: 'Ma jiraan aragtiyo firfircoon',
      flag: 'Ma jiraan calaamado firfircoon',
      risk: 'Ma jiraan khataro firfircoon',
      recommendation: 'Ma jiraan talooyin firfircoon',
    },
    evaluated: 'La qiimeeyay',
    dataAsOf: 'xogta illaa',
    viewAll: 'Dhammaan arag',
    whyAmISeeing: 'Maxaan tan u arkayaa?',
    collapse: 'Laab',
    expand: 'Fidi',
    refresh: 'Cusboonaysii',
    chainSelected: 'Silsilad xiriirsan waa la doortay',
    clearChain: 'Nadiifi',
    acknowledge: 'Aqbal',
    acknowledged: 'La aqbalay',
    snooze: 'Hakad geli',
    assign: 'U xilsaar',
    createProposal: 'Abuur soo jeedin',
    proposalCreated: 'Loogu diray ansixinta',
    useful: 'Faaʼiido leh',
    notUseful: 'Faaʼiido lahayn',
    evidenceTitle: 'Caddayn iyo Faahfaahin',
    chainTitle: 'Silsiladda Sababta',
    timelineTitle: 'Taariikhda',
    ruleTitle: 'Xeerka iyo Kiciyaha',
    noActiveItems: 'Wax kiciyey ma jiraan',
    partialPrefix: 'Xog qayb ah',
  },
};
