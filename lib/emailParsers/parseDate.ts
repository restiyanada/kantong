// BCA writes 3-letter month abbreviations in Indonesian, DBS and Grab in
// English. Most overlap (Jan, Feb, Mar, Apr, Jun, Jul, Sep, Nov), but four
// don't: Mei/Agu/Okt/Des vs May/Aug/Oct/Dec. Accept both everywhere.
const MONTH_ABBREV: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", mei: "05", may: "05",
  jun: "06", jul: "07", agu: "08", aug: "08", sep: "09", okt: "10",
  oct: "10", nov: "11", des: "12", dec: "12",
};

const INDONESIAN_MONTHS: Record<string, string> = {
  januari: "01", februari: "02", maret: "03", april: "04", mei: "05",
  juni: "06", juli: "07", agustus: "08", september: "09", oktober: "10",
  november: "11", desember: "12",
};

const ABBREV_MONTH_RE = new RegExp(
  `(?<!\\d)(\\d{1,2})[\\s-]+(${Object.keys(MONTH_ABBREV).join("|")})[a-z]*[\\s-]+(\\d{2,4})`,
  "i"
);

/**
 * "26 Mei 2026" / "13 Jul 26" / "25-Sep-2026" -> YYYY-MM-DD (BCA, DBS, Grab).
 * Accepts Indonesian or English 3-letter month abbreviations. The month must
 * be a real abbreviation and the day cannot be preceded by another digit so
 * trailing digits in amounts (e.g. "Rp 13000\nTanggal\n12 Jun 26") never
 * false-positive before the real date.
 */
export function parseAbbrevMonthDate(text: string): string | null {
  const match = ABBREV_MONTH_RE.exec(text);
  if (!match) return null;
  const [, day, monAbbrev, yearRaw] = match;
  const month = MONTH_ABBREV[monAbbrev.toLowerCase()];
  if (!month) return null;
  const year = yearRaw.length === 2 ? `20${yearRaw}` : yearRaw;
  return `${year}-${month}-${day.padStart(2, "0")}`;
}

/** "24 Juni 2026" -> "2026-06-24" (Danamon — full Indonesian month names). */
export function parseIndonesianDate(text: string): string | null {
  const match = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(text);
  if (!match) return null;
  const [, day, monName, year] = match;
  const month = INDONESIAN_MONTHS[monName.toLowerCase()];
  if (!month) return null;
  return `${year}-${month}-${day.padStart(2, "0")}`;
}

/** "15-06-2026" or "15/06/2026" (DD-MM-YYYY) -> "2026-06-15" (DBS, BCA). */
export function parseDashedDMYDate(text: string): string | null {
  const match = /(\d{2})[-/](\d{2})[-/](\d{4})/.exec(text);
  if (!match) return null;
  const [, day, month, year] = match;
  return `${year}-${month}-${day}`;
}