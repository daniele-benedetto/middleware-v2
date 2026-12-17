import type { QuestionnaireFigureChart } from "@/lib/questionnaire-reports/figure-spec";

export type QuestionnaireFigureFieldType =
  | "boolean"
  | "singleChoice"
  | "multipleChoice"
  | "scale"
  | "integer"
  | "decimal"
  | "date"
  | "datetime"
  | "grid";

const CHARTS_BY_FIELD_TYPE: Record<QuestionnaireFigureFieldType, QuestionnaireFigureChart[]> = {
  singleChoice: ["rankedBars", "columns", "segmentedBar", "waffle", "diverging", "dumbbell"],
  multipleChoice: ["rankedBars", "dumbbell"],
  boolean: ["waffle", "segmentedBar", "rankedBars", "dumbbell"],
  scale: ["diverging", "columns", "histogram", "scatter", "mirrorHistogram"],
  integer: ["histogram", "scatter", "mirrorHistogram"],
  decimal: ["histogram", "scatter", "mirrorHistogram"],
  date: ["timeColumns"],
  datetime: ["timeColumns", "hourColumns"],
  grid: ["heatmap", "diverging"],
};

const SECOND_FIELD_TYPES: Partial<
  Record<QuestionnaireFigureChart, readonly QuestionnaireFigureFieldType[]>
> = {
  dumbbell: ["singleChoice", "boolean"],
  scatter: ["scale", "integer", "decimal"],
  mirrorHistogram: ["scale", "integer", "decimal"],
};

export function isQuestionnaireFigureFieldType(
  value: string,
): value is QuestionnaireFigureFieldType {
  return value in CHARTS_BY_FIELD_TYPE;
}

export function listQuestionnaireFigureCharts(fieldType: string): QuestionnaireFigureChart[] {
  return isQuestionnaireFigureFieldType(fieldType) ? CHARTS_BY_FIELD_TYPE[fieldType] : [];
}

export function isQuestionnaireFigureChartCompatible(
  chart: QuestionnaireFigureChart,
  fieldType: string,
) {
  return listQuestionnaireFigureCharts(fieldType).includes(chart);
}

export function listQuestionnaireFigureSecondFieldTypes(
  chart: QuestionnaireFigureChart,
): readonly QuestionnaireFigureFieldType[] {
  return SECOND_FIELD_TYPES[chart] ?? [];
}

export function requiresQuestionnaireFigureSecondField(chart: QuestionnaireFigureChart) {
  return listQuestionnaireFigureSecondFieldTypes(chart).length > 0;
}
