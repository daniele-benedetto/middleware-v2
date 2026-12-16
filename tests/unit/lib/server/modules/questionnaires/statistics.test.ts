import {
  allocateWholePercentages,
  calculateMedian,
  calculateQuartiles,
  createHourlyDistribution,
  createNumericDistribution,
  createTemporalDistribution,
  roundWholePercentage,
} from "@/lib/server/modules/questionnaires/service/statistics";

const ids = {
  field: "00000000-0000-4000-8000-000000000001",
};

function numericField(type: "integer" | "decimal") {
  return {
    id: ids.field,
    type,
    label: "Valore",
    required: false,
    publicResults: true,
    ...(type === "integer" ? { integerVisualization: "histogram" as const } : {}),
  };
}

function edges(distribution: Array<{ minimum: number; maximum: number }>) {
  return distribution.map((bucket) => [bucket.minimum, bucket.maximum]);
}

describe("questionnaire statistics", () => {
  it("calculates median, quartiles and IQR", () => {
    expect(calculateMedian([1, 2, 3, 4])).toBe(2.5);
    expect(calculateQuartiles([1, 2, 3, 4])).toEqual({ q1: 1.75, q3: 3.25, iqr: 1.5 });
  });

  it("creates at most eight decimal histogram buckets with percentages", () => {
    const distribution = createNumericDistribution(
      {
        id: ids.field,
        type: "decimal",
        label: "Valore",
        required: false,
        publicResults: true,
      },
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    );

    expect(distribution.discrete).toBe(false);
    expect(distribution.distribution.length).toBeLessThanOrEqual(8);
    expect(distribution.distribution.reduce((sum, bucket) => sum + bucket.percentage, 0)).toBe(100);
  });

  it("aligns integer histograms to nice integer widths", () => {
    const { distribution } = createNumericDistribution(
      numericField("integer"),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    );

    expect(edges(distribution)).toEqual([
      [0, 5],
      [5, 10],
      [10, 15],
    ]);
    expect(distribution.map((bucket) => bucket.count)).toEqual([4, 5, 1]);
  });

  it("does not reveal the exact minimum and maximum through bucket edges", () => {
    const { distribution } = createNumericDistribution(
      numericField("integer"),
      [13, 17, 22, 38, 41],
    );

    expect(edges(distribution)).toEqual([
      [10, 20],
      [20, 30],
      [30, 40],
      [40, 50],
    ]);
    expect(edges(distribution).flat()).not.toContain(13);
    expect(edges(distribution).flat()).not.toContain(41);
  });

  it("uses decimal nice widths and keeps every value in a half-open bucket", () => {
    const values = [0, 0.1, 0.2, 0.3, 0.35, 0.6, 0.7, 0.9, 1];
    const { distribution } = createNumericDistribution(numericField("decimal"), values);

    expect(edges(distribution)).toEqual([
      [0, 0.5],
      [0.5, 1],
      [1, 1.5],
    ]);
    expect(distribution.map((bucket) => bucket.count)).toEqual([5, 3, 1]);
  });

  it("puts identical values in one unit bucket", () => {
    const { distribution } = createNumericDistribution(numericField("integer"), [7, 7, 7]);

    expect(distribution).toEqual([{ minimum: 7, maximum: 8, count: 3, percentage: 100 }]);
  });

  it("never exceeds eight histogram buckets", () => {
    const values = Array.from({ length: 200 }, (_, index) => index * 7);
    const { distribution } = createNumericDistribution(numericField("integer"), values);

    expect(distribution.length).toBeLessThanOrEqual(8);
    expect(distribution.reduce((sum, bucket) => sum + bucket.count, 0)).toBe(200);
  });

  it("computes percentages on the given total of valid responses", () => {
    const { distribution } = createNumericDistribution(
      { ...numericField("integer"), integerVisualization: "discrete" },
      [1, 1, 2, 2],
      8,
    );

    expect(distribution.map((bucket) => bucket.percentage)).toEqual([25, 25]);
  });

  it("buckets datetimes by the Europe/Rome calendar day", () => {
    expect(createTemporalDistribution(["2025-03-09T23:30:00.000Z"]).distribution[0]?.date).toBe(
      "2025-03-10",
    );
    expect(createTemporalDistribution(["2025-07-14T21:59:00.000Z"]).distribution[0]?.date).toBe(
      "2025-07-14",
    );
    expect(createTemporalDistribution(["2025-07-14T22:00:00.000Z"]).distribution[0]?.date).toBe(
      "2025-07-15",
    );
  });

  it("keeps plain dates as calendar dates", () => {
    expect(createTemporalDistribution(["2025-03-09"]).distribution[0]?.date).toBe("2025-03-09");
  });

  it("allocates whole percentages that sum to 100", () => {
    expect(allocateWholePercentages([1, 1, 1], 3)).toEqual([34, 33, 33]);
    expect(allocateWholePercentages([2, 1], 3)).toEqual([67, 33]);
    expect(allocateWholePercentages([29, 71], 100)).toEqual([29, 71]);
    expect(
      allocateWholePercentages([1, 1, 1, 1, 1, 1, 1], 7).reduce((sum, value) => sum + value, 0),
    ).toBe(100);
    expect(allocateWholePercentages([0, 0], 0)).toEqual([0, 0]);
  });

  it("rounds a single percentage to a whole number", () => {
    expect(roundWholePercentage(2, 3)).toBe(67);
    expect(roundWholePercentage(0, 0)).toBe(0);
  });

  it("buckets datetimes in Europe/Rome and selects temporal buckets", () => {
    const distribution = createTemporalDistribution([
      "2026-01-01T23:00:00-05:00",
      "2026-01-02T01:00:00+01:00",
    ]);

    expect(distribution.bucketUnit).toBe("day");
    expect(distribution.distribution).toEqual([
      expect.objectContaining({ date: "2026-01-02", count: 2, percentage: 100 }),
    ]);
  });

  it("fills event gaps and uses annual buckets for long ranges", () => {
    const eventDistribution = createTemporalDistribution(["2026-01-01", "2026-01-03"], "event");
    const annualDistribution = createTemporalDistribution(
      ["2020-01-01", "2024-01-01"],
      "distribution",
    );

    expect(eventDistribution.includeEmptyBuckets).toBe(true);
    expect(eventDistribution.distribution).toHaveLength(3);
    expect(eventDistribution.distribution[1]).toMatchObject({ date: "2026-01-02", count: 0 });
    expect(annualDistribution.bucketUnit).toBe("year");
  });

  it("adapts buckets to the calendar distribution", () => {
    const monthlyDistribution = createTemporalDistribution(["2026-01-05", "2026-11-18"]);
    const dailyDistribution = createTemporalDistribution(["2026-01-05", "2026-01-18"]);
    const quarterlyDistribution = createTemporalDistribution(["2020-01-01", "2023-12-31"]);

    expect(monthlyDistribution.bucketUnit).toBe("month");
    expect(dailyDistribution.bucketUnit).toBe("day");
    expect(quarterlyDistribution.bucketUnit).toBe("quarter");
  });

  it("creates all Europe/Rome hour buckets", () => {
    const distribution = createHourlyDistribution([
      "2026-01-01T23:00:00-05:00",
      "2026-01-02T01:00:00+01:00",
    ]);

    expect(distribution).toHaveLength(24);
    expect(distribution[1]).toMatchObject({ hour: 1, count: 1, percentage: 50 });
    expect(distribution[5]).toMatchObject({ hour: 5, count: 1, percentage: 50 });
  });
});
