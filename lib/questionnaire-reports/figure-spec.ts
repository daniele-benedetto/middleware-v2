import { z } from "zod";

export const QUESTIONNAIRE_FIGURE_NODE_TYPE = "questionnaireFigure";
export const QUESTIONNAIRE_KEY_FIGURE_NODE_TYPE = "keyFigure";

export const questionnaireFigureChartSchema = z.enum([
  "rankedBars",
  "columns",
  "segmentedBar",
  "waffle",
  "diverging",
  "histogram",
  "heatmap",
  "dumbbell",
  "scatter",
  "mirrorHistogram",
  "timeColumns",
  "hourColumns",
]);

export const questionnaireFigureWidthSchema = z.enum(["wide", "text"]);

const optionIdListSchema = z.array(z.string().min(1)).max(60);

export const questionnaireFigureSpecSchema = z.object({
  version: z.literal(1),
  figureId: z.string().min(1).max(80),
  chart: questionnaireFigureChartSchema,
  fieldId: z.string().uuid(),
  secondFieldId: z.string().uuid().nullable().default(null),
  kicker: z.string().max(80).default(""),
  title: z.string().max(200).default(""),
  note: z.string().max(300).default(""),
  width: questionnaireFigureWidthSchema.default("wide"),
  excludedOptionIds: optionIdListSchema.default([]),
  highlightedOptionIds: optionIdListSchema.default([]),
  neutralOptionId: z.string().min(1).nullable().default(null),
  groupOptionIds: z.array(z.string().min(1)).max(2).default([]),
  xLabel: z.string().max(60).default(""),
  yLabel: z.string().max(60).default(""),
  unit: z.string().max(12).default(""),
});

export const questionnaireKeyFigureSchema = z.object({
  value: z.string().trim().min(1).max(24),
  label: z.string().trim().min(1).max(140),
});

export const questionnaireKeyFiguresSchema = z.array(questionnaireKeyFigureSchema).max(3);

export type QuestionnaireFigureChart = z.infer<typeof questionnaireFigureChartSchema>;
export type QuestionnaireFigureWidth = z.infer<typeof questionnaireFigureWidthSchema>;
export type QuestionnaireFigureSpec = z.infer<typeof questionnaireFigureSpecSchema>;
export type QuestionnaireKeyFigure = z.infer<typeof questionnaireKeyFigureSchema>;

export function parseQuestionnaireFigureSpec(value: unknown): QuestionnaireFigureSpec | null {
  const result = questionnaireFigureSpecSchema.safeParse(value);
  return result.success ? result.data : null;
}

export function parseQuestionnaireKeyFigure(value: unknown): QuestionnaireKeyFigure | null {
  const result = questionnaireKeyFigureSchema.safeParse(value);
  return result.success ? result.data : null;
}

type RichTextNode = { type?: unknown; attrs?: unknown; content?: unknown };

export function collectQuestionnaireFigureSpecs(document: unknown): QuestionnaireFigureSpec[] {
  const specs: QuestionnaireFigureSpec[] = [];
  const visit = (node: RichTextNode) => {
    if (node.type === QUESTIONNAIRE_FIGURE_NODE_TYPE) {
      const spec = parseQuestionnaireFigureSpec(node.attrs);
      if (spec) specs.push(spec);
    }
    if (Array.isArray(node.content)) node.content.forEach((child) => visit(child as RichTextNode));
  };
  if (document && typeof document === "object") visit(document as RichTextNode);
  return specs;
}
