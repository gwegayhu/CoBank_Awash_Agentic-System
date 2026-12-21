import type { CreditClauseResult, CreditSpreadResult } from '../core/contracts.ts';
import {
  addMoney,
  calcDebtToEbitda,
  calcDebtToEquity,
  calcDscr,
  calcLtv,
  ratioLiquidity,
  subMoney,
  toScaled,
} from '../core/decimalCalc.ts';
import { publishSignal } from '../core/signalBus.ts';

export interface CreditSpreadInput {
  borrowerName: string;
  currentAssets: number;
  currentLiabilities: number;
  inventory: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  revenue: number;
  ebitda: number;
  debtService: number;
  totalDebt: number;
  loanAmount: number;
  collateralValue: number;
  borrowerExposurePct: number;
}

/**
 * Volume 3 — Deterministic Credit Assessment & Clause-by-Clause Policy Engine (CP-4.2)
 */
export function runDeterministicCreditSpread(input: CreditSpreadInput): CreditSpreadResult {
  const liabilitiesPlusEquity = addMoney(String(input.totalLiabilities), String(input.totalEquity));
  const bsGap = subMoney(String(input.totalAssets), liabilitiesPlusEquity);
  const absGap = toScaled(bsGap) < 0n ? -toScaled(bsGap) : toScaled(bsGap);
  const footingPassed = absGap <= toScaled('1.00');

  const footing_checks = [
    {
      name: 'Balance Sheet Footing (Assets = Liabilities + Equity)',
      passed: footingPassed,
      detail: footingPassed
        ? `Balanced cleanly (${input.totalAssets.toLocaleString()} vs ${liabilitiesPlusEquity}).`
        : `Discrepancy of ${bsGap} detected — requires analyst reconciliation before approval.`,
    },
    {
      name: 'EBITDA Sanity vs. Revenue',
      passed: input.ebitda <= input.revenue,
      detail: input.ebitda <= input.revenue
        ? `EBITDA (${input.ebitda.toLocaleString()}) ≤ Revenue (${input.revenue.toLocaleString()}).`
        : 'EBITDA exceeds Revenue — flag for accounting review.',
    },
  ];

  const liq = ratioLiquidity(input.currentAssets, input.currentLiabilities, input.inventory);
  const dscr = calcDscr(input.ebitda, input.debtService);
  const dte = calcDebtToEquity(input.totalDebt, input.totalEquity);
  const dtebitda = calcDebtToEbitda(input.totalDebt, input.ebitda);
  const ltv = calcLtv(input.loanAmount, input.collateralValue);

  const ratios = [
    { key: 'current_ratio', label: 'Current Ratio', value: `${liq.current_ratio.value}x`, formula: liq.current_ratio.formula_text, warning: liq.current_ratio.warnings[0] },
    { key: 'quick_ratio', label: 'Quick Ratio', value: `${liq.quick_ratio.value}x`, formula: liq.quick_ratio.formula_text, warning: liq.quick_ratio.warnings[0] },
    { key: 'dscr', label: 'DSCR', value: `${dscr.value}x`, formula: dscr.formula_text, warning: dscr.warnings[0] },
    { key: 'debt_to_equity', label: 'Debt / Equity', value: `${dte.value}x`, formula: dte.formula_text, warning: dte.warnings[0] },
    { key: 'debt_to_ebitda', label: 'Debt / EBITDA', value: `${dtebitda.value}x`, formula: dtebitda.formula_text, warning: dtebitda.warnings[0] },
    { key: 'ltv', label: 'Loan-to-Value (LTV)', value: `${ltv.value}%`, formula: ltv.formula_text, warning: ltv.warnings[0] },
  ];

  const crVal = Number(liq.current_ratio.value);
  const dscrVal = Number(dscr.value);
  const ltvVal = Number(ltv.value);
  const dtebitdaVal = Number(dtebitda.value);

  const clauses: CreditClauseResult[] = [
    {
      clause_id: 'CP-4.2-§3.1',
      rule: 'Single-borrower exposure limit',
      threshold: '≤ 25.0% of Core Capital',
      observed: `${input.borrowerExposurePct.toFixed(1)}%`,
      status: input.borrowerExposurePct <= 25 ? 'PASS' : 'FAIL',
      source: 'Enterprise Credit Policy v4.2',
    },
    {
      clause_id: 'CP-4.2-§4.2',
      rule: 'Leverage ceiling (Debt / EBITDA)',
      threshold: '≤ 4.00x',
      observed: `${dtebitda.value}x`,
      status: !Number.isNaN(dtebitdaVal) && dtebitdaVal <= 4.0 ? 'PASS' : dtebitdaVal <= 4.75 ? 'EXCEPTION' : 'FAIL',
      source: 'Enterprise Credit Policy v4.2',
    },
    {
      clause_id: 'CP-4.2-§5.1',
      rule: 'Maximum LTV (collateral coverage ≥ 1.25x)',
      threshold: '≤ 80.0%',
      observed: `${ltv.value}%`,
      status: !Number.isNaN(ltvVal) && ltvVal <= 80 ? 'PASS' : ltvVal <= 90 ? 'EXCEPTION' : 'FAIL',
      source: 'Enterprise Credit Policy v4.2',
    },
    {
      clause_id: 'CP-4.2-§6.3',
      rule: 'Minimum Debt Service Coverage (DSCR)',
      threshold: '≥ 1.25x',
      observed: `${dscr.value}x`,
      status: !Number.isNaN(dscrVal) && dscrVal >= 1.25 ? 'PASS' : dscrVal >= 1.1 ? 'EXCEPTION' : 'FAIL',
      source: 'Enterprise Credit Policy v4.2',
    },
    {
      clause_id: 'CP-4.2-§7.1',
      rule: 'Minimum Current Ratio',
      threshold: '≥ 1.20x',
      observed: `${liq.current_ratio.value}x`,
      status: !Number.isNaN(crVal) && crVal >= 1.2 ? 'PASS' : crVal >= 1.0 ? 'EXCEPTION' : 'FAIL',
      source: 'Enterprise Credit Policy v4.2',
    },
  ];

  const failCount = clauses.filter((c) => c.status === 'FAIL').length;
  const excCount = clauses.filter((c) => c.status === 'EXCEPTION').length;

  let overall_recommendation = 'Eligible for standard Credit Committee approval (human sign-off required).';
  if (!footingPassed) {
    overall_recommendation = 'HOLD — Resolve Balance Sheet footing discrepancy prior to underwriting.';
  } else if (failCount > 0) {
    overall_recommendation = `ESCALATE / DECLINE CANDIDATE — ${failCount} hard policy clause failure(s). Requires Board Risk Committee waiver to proceed.`;
  } else if (excCount > 0) {
    overall_recommendation = `CONDITIONAL EXCEPTION — ${excCount} clause(s) in exception band. Propose additional collateral or covenant tightening for Credit Committee.`;
  }

  return {
    borrower_name: input.borrowerName,
    footing_checks,
    ratios,
    clauses,
    overall_recommendation,
    policy_version: 'CP-4.2 (In Force)',
  };
}

/**
 * Volume 3 — Multi-Horizon Liquidity Forecast Ladder (Intraday, T+1..T+7, T+30, T+90)
 */
export function buildLiquidityForecastLadder(outflowStressPct = 0) {
  const clampedStress = Math.max(0, Math.min(40, outflowStressPct));
  const stressFactor = 1 - clampedStress / 100 * 0.42;

  const baseBuckets = [
    { horizon: 'Intraday +2h', p50: 0.72, spread: 0.04, netGapM: 42 },
    { horizon: 'Intraday +6h', p50: 0.79, spread: 0.06, netGapM: 68 },
    { horizon: 'T+1', p50: 2.54, spread: 0.11, netGapM: 35 },
    { horizon: 'T+2', p50: 2.59, spread: 0.13, netGapM: 50 },
    { horizon: 'T+3', p50: 2.67, spread: 0.16, netGapM: 80 },
    { horizon: 'T+5', p50: 2.61, spread: 0.19, netGapM: -60 },
    { horizon: 'T+7', p50: 2.73, spread: 0.22, netGapM: 120 },
    { horizon: 'T+30', p50: 2.86, spread: 0.34, netGapM: 130 },
    { horizon: 'T+90', p50: 3.04, spread: 0.49, netGapM: 180 },
  ];

  const buckets = baseBuckets.map((b) => {
    const stressedP50 = Number((b.p50 * stressFactor).toFixed(2));
    const p10 = Number(Math.max(0.2, stressedP50 - b.spread * (1 + clampedStress / 50)).toFixed(2));
    const p90 = Number((stressedP50 + b.spread).toFixed(2));
    return {
      horizon: b.horizon,
      p10,
      p50: stressedP50,
      p90,
      netGapM: Math.round(b.netGapM - clampedStress * 6.5),
    };
  });

  const baselineLcr = 132;
  const stressedLcr = Number(Math.max(68, baselineLcr - clampedStress * 1.45).toFixed(1));
  const survivalDays = Math.max(11, Math.round(94 - clampedStress * 1.85));
  const breach = stressedLcr < 105;

  if (breach) {
    publishSignal({
      type: 'liquidity.warning',
      version: 1,
      subject: { desk: 'ALM / Treasury', stress_pct: `${clampedStress}%` },
      severity: stressedLcr < 100 ? 'critical' : 'high',
      payload: { stressed_lcr: stressedLcr, survival_days: survivalDays, regulatory_floor: 100 },
      evidence_ids: ['EVD-TREASURY-LADDER'],
      producer: 'agent-liquidity',
      dedupe_key: `liquidity-stress-${clampedStress}`,
      ttl_seconds: 3600,
    });
  }

  return {
    stress_pct: clampedStress,
    baseline_lcr: baselineLcr,
    stressed_lcr: stressedLcr,
    regulatory_floor_lcr: 100,
    survival_days: survivalDays,
    breach,
    buckets,
    mitigation_options: [
      { action: 'Activate NBE standing repo facility', impact_lcr: '+14.0%', cost_bps: '185 bps', approval: 'ALCO Chair (L2)' },
      { action: 'Sweep idle EUR/GBP entity balances into USD pool', impact_lcr: '+8.5%', cost_bps: '25 bps', approval: 'Group Treasurer (L2)' },
      { action: 'Pause discretionary corporate drawdowns > T+7', impact_lcr: '+6.0%', cost_bps: '0 bps', approval: 'CEO + CRO (L2)' },
    ],
  };
}
