const MAX_DATABASE_PAISE = 2_147_483_647;

export function parseRupeesToPaise(value: string): number | null {
  const cleaned = value.trim();
  const match = /^(0|[1-9]\d*)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const rupees = BigInt(match[1]);
  const paise = BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  const amount = rupees * BigInt(100) + paise;
  if (amount > BigInt(MAX_DATABASE_PAISE)) return null;
  return Number(amount);
}

export function parseGstPercentToBasisPoints(value: string): number | null {
  const match = /^(0|[1-9]\d?)(?:\.(\d{0,2}))?$/.exec(value.trim());
  if (!match) return null;
  const whole = Number(match[1]);
  const decimal = Number((match[2] ?? "").padEnd(2, "0") || "0");
  const basisPoints = whole * 100 + decimal;
  return basisPoints <= 10_000 ? basisPoints : null;
}

export function formatDateRange(startDate: string | null, endDate: string | null): string {
  if (!startDate && !endDate) return "Dates not set";
  const format = (date: string) =>
    new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(`${date.slice(0, 10)}T00:00:00`));
  if (startDate && endDate) return `${format(startDate)} — ${format(endDate)}`;
  return startDate ? `From ${format(startDate)}` : `Until ${format(endDate!)}`;
}

export function toDateInputValue(value: string | null): string {
  return value ? value.slice(0, 10) : "";
}
