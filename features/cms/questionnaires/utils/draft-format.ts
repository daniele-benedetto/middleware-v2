export function getDraftShare(draftCount: number, responseCount: number): number | null {
  const started = draftCount + responseCount;
  return started > 0 ? draftCount / started : null;
}

export function getDraftStepRatio(count: number, total: number): number {
  return total > 0 ? Math.min(1, Math.max(0, count / total)) : 0;
}
