import type { CSSProperties } from "react";

const RAMP_MIN_STRENGTH = 22;
const RAMP_LIGHT_TEXT_FROM = 70;

export function getAnalysisRampStrength(index: number, count: number) {
  if (count <= 1) return 100;
  return Math.round(RAMP_MIN_STRENGTH + ((100 - RAMP_MIN_STRENGTH) * index) / (count - 1));
}

export function getAnalysisRampStyle(strength: number) {
  return { "--analysis-ramp-strength": `${strength}%` } as CSSProperties;
}

export function getAnalysisRampTextClass(strength: number) {
  return strength >= RAMP_LIGHT_TEXT_FROM ? "text-background" : "text-foreground";
}
