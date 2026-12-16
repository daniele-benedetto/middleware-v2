export type AnalysisDateBucketUnit = "day" | "week" | "month" | "quarter" | "year";

const timeZone = "UTC";
const shortMonthFormatter = new Intl.DateTimeFormat("it-IT", { month: "short", timeZone });
const dayFormatter = new Intl.DateTimeFormat("it-IT", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone,
});
const monthFormatter = new Intl.DateTimeFormat("it-IT", {
  month: "long",
  year: "numeric",
  timeZone,
});

function parseBucketDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function formatDayMonth(date: Date) {
  return `${date.getUTCDate()} ${shortMonthFormatter.format(date)}`;
}

function formatQuarter(date: Date) {
  return `T${Math.floor(date.getUTCMonth() / 3) + 1} ${date.getUTCFullYear()}`;
}

export function formatAnalysisWeekRange(start: Date) {
  const end = addDays(start, 6);
  const startYear = start.getUTCFullYear();
  const endYear = end.getUTCFullYear();
  if (startYear !== endYear) {
    return `${formatDayMonth(start)} ${startYear} – ${formatDayMonth(end)} ${endYear}`;
  }
  if (start.getUTCMonth() !== end.getUTCMonth()) {
    return `${formatDayMonth(start)} – ${formatDayMonth(end)} ${endYear}`;
  }
  return `${start.getUTCDate()}–${end.getUTCDate()} ${shortMonthFormatter.format(end)} ${endYear}`;
}

export function formatAnalysisDateBucket(value: string, unit: AnalysisDateBucketUnit) {
  const date = parseBucketDate(value);
  if (!date) return value;
  if (unit === "quarter") return formatQuarter(date);
  if (unit === "year") return String(date.getUTCFullYear());
  if (unit === "month") return monthFormatter.format(date);
  if (unit === "week") return formatAnalysisWeekRange(date);
  return dayFormatter.format(date);
}

export function formatAnalysisDateAxisLabel(value: string, unit: AnalysisDateBucketUnit) {
  const date = parseBucketDate(value);
  if (!date) return value;
  if (unit === "quarter") return formatQuarter(date);
  if (unit === "year") return String(date.getUTCFullYear());
  if (unit === "month") return `${shortMonthFormatter.format(date)} ${date.getUTCFullYear()}`;
  return formatDayMonth(date);
}

export function formatAnalysisHour(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}
