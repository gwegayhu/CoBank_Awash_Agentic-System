/**
 * Parameterised Gregorian <-> Ethiopian Calendar & Ethiopian Fiscal Year converter.
 * Uses Julian Day Number (JDN) arithmetic — zero external deps, deterministic.
 * Default Ethiopian fiscal year starts Hamle 1 (July 8 Gregorian; July 9 on leap prep — verify with Bank Finance).
 */

export const ETHIOPIAN_MONTHS = [
  { index: 1, en: 'Meskerem', am: 'መስከረም', status: 'machine_draft' },
  { index: 2, en: 'Tikimt', am: 'ጥቅምት', status: 'machine_draft' },
  { index: 3, en: 'Hidar', am: 'ኅዳር', status: 'machine_draft' },
  { index: 4, en: 'Tahsas', am: 'ታኅሣሥ', status: 'machine_draft' },
  { index: 5, en: 'Tir', am: 'ጥር', status: 'machine_draft' },
  { index: 6, en: 'Yekatit', am: 'የካቲት', status: 'machine_draft' },
  { index: 7, en: 'Megabit', am: 'መጋቢት', status: 'machine_draft' },
  { index: 8, en: 'Miazia', am: 'ሚያዝያ', status: 'machine_draft' },
  { index: 9, en: 'Ginbot', am: 'ግንቦት', status: 'machine_draft' },
  { index: 10, en: 'Sene', am: 'ሰኔ', status: 'machine_draft' },
  { index: 11, en: 'Hamle', am: 'ሐምሌ', status: 'machine_draft' },
  { index: 12, en: 'Nehase', am: 'ነሐሴ', status: 'machine_draft' },
  { index: 13, en: 'Pagume', am: 'ጳጉሜን', status: 'machine_draft' },
] as const;

const ETHIOPIC_EPOCH_JDN = 1723856; // 1 Meskerem 1 EC = JDN 1724221 - 365

function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

function jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

export function isEthiopianLeapYear(ecYear: number): boolean {
  return ecYear % 4 === 3;
}

export function gregorianToEthiopian(
  isoDate: string,
  fiscalStartMonthEc = 11
): {
  gregorian: string;
  ethiopian: { year: number; month: number; day: number; monthName: string; formatted: string };
  fiscalYear: string;
  fiscalQuarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  conventionNote: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid ISO Gregorian date '${isoDate}'. Expected YYYY-MM-DD.`);
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const jdn = gregorianToJdn(y, m, d);

  const r = (jdn - ETHIOPIC_EPOCH_JDN) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const ecYear =
    4 * Math.floor((jdn - ETHIOPIC_EPOCH_JDN) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const ecMonth = Math.floor(n / 30) + 1;
  const ecDay = (n % 30) + 1;

  const monthObj = ETHIOPIAN_MONTHS[Math.min(12, Math.max(0, ecMonth - 1))];
  const formatted = `${ecYear}-${String(ecMonth).padStart(2, '0')}-${String(ecDay).padStart(2, '0')} EC (${ecDay} ${monthObj.en} ${ecYear})`;

  // Fiscal year label (parameterised; Hamle 1 default = month 11)
  const fyStartYearEc = ecMonth >= fiscalStartMonthEc ? ecYear : ecYear - 1;
  const fiscalYear = `EFY ${fyStartYearEc}/${String((fyStartYearEc + 1) % 100).padStart(2, '0')}`;
  const monthsSinceStart = (ecMonth - fiscalStartMonthEc + 12) % 12;
  const qIdx = Math.min(3, Math.floor(monthsSinceStart / 3));
  const fiscalQuarter = (['Q1', 'Q2', 'Q3', 'Q4'] as const)[qIdx];

  return {
    gregorian: isoDate,
    ethiopian: { year: ecYear, month: ecMonth, day: ecDay, monthName: monthObj.en, formatted },
    fiscalYear,
    fiscalQuarter,
    conventionNote: 'PROPOSED default: FY starts Hamle 1 (verify with Bank Finance team).',
  };
}

export function ethiopianToGregorian(ecYear: number, ecMonth: number, ecDay: number): string {
  if (ecMonth < 1 || ecMonth > 13) throw new Error(`Invalid Ethiopian month: ${ecMonth}`);
  const maxDays = ecMonth === 13 ? (isEthiopianLeapYear(ecYear) ? 6 : 5) : 30;
  if (ecDay < 1 || ecDay > maxDays) throw new Error(`Invalid Ethiopian day ${ecDay} for month ${ecMonth} (max ${maxDays})`);
  const jdn = ETHIOPIC_EPOCH_JDN + 365 + 365 * (ecYear - 1) + Math.floor(ecYear / 4) + 30 * (ecMonth - 1) + ecDay - 1;
  const g = jdnToGregorian(jdn);
  return `${String(g.year).padStart(4, '0')}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
}
