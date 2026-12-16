import { getDraftShare, getDraftStepRatio } from "@/features/cms/questionnaires/utils/draft-format";

describe("draft format helpers", () => {
  it("computes the share of in-progress compilations", () => {
    expect(getDraftShare(0, 0)).toBeNull();
    expect(getDraftShare(1, 3)).toBe(0.25);
  });

  it("bounds step ratios", () => {
    expect(getDraftStepRatio(3, 0)).toBe(0);
    expect(getDraftStepRatio(2, 4)).toBe(0.5);
    expect(getDraftStepRatio(5, 4)).toBe(1);
  });
});
