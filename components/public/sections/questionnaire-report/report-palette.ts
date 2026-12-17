export const reportPalette = {
  accent: "#c13814",
  accentSoft: "#e8a689",
  accentFaint: "#f3d6c8",
  cool: "#0f78a0",
  coolSoft: "#8fbfd2",
  neutral: "#d8cfc3",
  context: "rgba(0, 0, 0, 0.3)",
  other: "#b9b0a5",
  track: "rgba(0, 0, 0, 0.06)",
  sequential: ["#efd9cc", "#da8a66", "#c85530", "#a12d0e", "#5e1806"],
} as const;

export function pickSequentialStep(value: number, thresholds: readonly number[]) {
  const index = thresholds.findIndex((threshold) => value < threshold);
  const step = index === -1 ? thresholds.length : index;
  return reportPalette.sequential[Math.min(step, reportPalette.sequential.length - 1)];
}

export function isDarkSequentialStep(color: string) {
  return color === reportPalette.sequential[3] || color === reportPalette.sequential[4];
}

export function formatReportPercentage(value: number) {
  return `${Math.round(value)}%`;
}
