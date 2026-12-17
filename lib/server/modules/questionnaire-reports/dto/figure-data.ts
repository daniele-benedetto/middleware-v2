import { z } from "zod";

import { questionnaireFigureSpecSchema } from "@/lib/questionnaire-reports/figure-spec";

const percentageSchema = z.number().min(0).max(100);
const labelSchema = z.string();

const barItemSchema = z.object({
  id: z.string(),
  label: labelSchema,
  percentage: percentageSchema,
  highlighted: z.boolean(),
  muted: z.boolean(),
});

const barsDataSchema = z.object({
  kind: z.literal("bars"),
  multiple: z.boolean(),
  items: z.array(barItemSchema),
});

const partsDataSchema = z.object({
  kind: z.literal("parts"),
  items: z.array(barItemSchema),
});

export const divergingSideSchema = z.enum(["left", "neutral", "right"]);

const divergingSegmentSchema = z.object({
  label: labelSchema,
  percentage: percentageSchema,
  side: divergingSideSchema,
  step: z.number().int().nonnegative(),
});

const divergingDataSchema = z.object({
  kind: z.literal("diverging"),
  legend: z.array(divergingSegmentSchema.omit({ percentage: true })),
  rows: z.array(
    z.object({
      id: z.string(),
      label: labelSchema,
      segments: z.array(divergingSegmentSchema),
    }),
  ),
});

const binSchema = z.object({ label: labelSchema, percentage: percentageSchema });

const histogramDataSchema = z.object({
  kind: z.literal("histogram"),
  bins: z.array(binSchema),
  medianIndex: z.number().int().nonnegative().nullable(),
  median: z.number().nullable(),
  q1: z.number().nullable(),
  q3: z.number().nullable(),
});

const heatmapDataSchema = z.object({
  kind: z.literal("heatmap"),
  columns: z.array(z.object({ id: z.string(), label: labelSchema })),
  rows: z.array(
    z.object({
      id: z.string(),
      label: labelSchema,
      percentages: z.array(percentageSchema),
    }),
  ),
});

const dumbbellDataSchema = z.object({
  kind: z.literal("dumbbell"),
  groups: z.tuple([labelSchema, labelSchema]),
  rows: z.array(
    z.object({
      id: z.string(),
      label: labelSchema,
      first: percentageSchema,
      second: percentageSchema,
    }),
  ),
});

const scatterDataSchema = z.object({
  kind: z.literal("scatter"),
  xLabel: labelSchema,
  yLabel: labelSchema,
  axisMinimum: z.number(),
  axisMaximum: z.number(),
  points: z.array(z.object({ x: z.number(), y: z.number() })),
  median: z.object({ x: z.number(), y: z.number() }),
  aboveShare: percentageSchema,
  medianDifference: z.number(),
});

const mirrorDataSchema = z.object({
  kind: z.literal("mirror"),
  leftLabel: labelSchema,
  rightLabel: labelSchema,
  bins: z.array(z.object({ label: labelSchema, left: percentageSchema, right: percentageSchema })),
  leftMedianIndex: z.number().int().nonnegative().nullable(),
  rightMedianIndex: z.number().int().nonnegative().nullable(),
  leftMedian: z.number().nullable(),
  rightMedian: z.number().nullable(),
});

const timeDataSchema = z.object({
  kind: z.literal("time"),
  bins: z.array(binSchema),
});

export const questionnaireFigureUnavailableReasonSchema = z.enum([
  "missingField",
  "incompatibleChart",
  "missingSecondField",
  "missingGroups",
  "noAnswers",
]);

const unavailableDataSchema = z.object({
  kind: z.literal("unavailable"),
  reason: questionnaireFigureUnavailableReasonSchema,
});

export const questionnaireFigureDataSchema = z.discriminatedUnion("kind", [
  barsDataSchema,
  partsDataSchema,
  divergingDataSchema,
  histogramDataSchema,
  heatmapDataSchema,
  dumbbellDataSchema,
  scatterDataSchema,
  mirrorDataSchema,
  timeDataSchema,
  unavailableDataSchema,
]);

export const questionnaireResolvedFigureSchema = z.object({
  spec: questionnaireFigureSpecSchema,
  question: labelSchema.nullable(),
  data: questionnaireFigureDataSchema,
});

export type QuestionnaireFigureData = z.infer<typeof questionnaireFigureDataSchema>;
export type QuestionnaireFigureDataKind = QuestionnaireFigureData["kind"];
export type QuestionnaireFigureUnavailableReason = z.infer<
  typeof questionnaireFigureUnavailableReasonSchema
>;
export type QuestionnaireResolvedFigure = z.infer<typeof questionnaireResolvedFigureSchema>;
export type QuestionnaireDivergingSide = z.infer<typeof divergingSideSchema>;
