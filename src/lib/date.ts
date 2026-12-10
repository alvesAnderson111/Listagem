const TIMEZONE_BR = "America/Sao_Paulo";

/**
 * Retorna a data atual no fuso America/Sao_Paulo no formato YYYY-MM-DD.
 */
export function getHojeSaoPaulo(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE_BR,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function isValidDateYYYYMMDD(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidMonthYYYYMM(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isValidYearYYYY(value: string): boolean {
  return /^\d{4}$/.test(value);
}

export function formatDateBR(yyyyMmDd: string): string {
  if (!isValidDateYYYYMMDD(yyyyMmDd)) return yyyyMmDd;
  const [y, m, d] = yyyyMmDd.split("-");
  return `${d}/${m}/${y}`;
}

export function formatWeekdayBR(yyyyMmDd: string): string {
  if (!isValidDateYYYYMMDD(yyyyMmDd)) return "";
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    weekday: "short",
  })
    .format(dt)
    .replace(".", "");
}

export const MESES_PT = [
  { value: "01", label: "Janeiro" },
  { value: "02", label: "Fevereiro" },
  { value: "03", label: "Março" },
  { value: "04", label: "Abril" },
  { value: "05", label: "Maio" },
  { value: "06", label: "Junho" },
  { value: "07", label: "Julho" },
  { value: "08", label: "Agosto" },
  { value: "09", label: "Setembro" },
  { value: "10", label: "Outubro" },
  { value: "11", label: "Novembro" },
  { value: "12", label: "Dezembro" },
] as const;

export function formatMonthLabel(yyyyMm: string): string {
  if (!isValidMonthYYYYMM(yyyyMm)) return yyyyMm;
  const [ano, mes] = yyyyMm.split("-");
  const nome = MESES_PT.find((m) => m.value === mes)?.label ?? mes;
  return `${nome} de ${ano}`;
}

export function formatTimestampBR(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIMEZONE_BR,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dt);
}
