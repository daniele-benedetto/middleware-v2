import { i18n } from "@/lib/i18n/public";

import type { AnalysisField } from "./analysis-field";
import type { PublicQuestionnaireAnalysisDto } from "@/lib/server/modules/questionnaires/dto/public";

export type AnalysisSectionQuestion = {
  index: number;
  field: AnalysisField;
};

export type AnalysisSection = {
  id: string;
  index: number;
  title: string;
  description: string | null;
  questions: AnalysisSectionQuestion[];
};

type AnalysisSectionSource = Pick<PublicQuestionnaireAnalysisDto, "fields" | "sections">;

function indexQuestions(fields: AnalysisField[]) {
  return new Map(fields.map((field, index) => [field.id, { index, field }]));
}

export function buildAnalysisSections(analysis: AnalysisSectionSource): AnalysisSection[] {
  const questionsById = indexQuestions(analysis.fields);
  return analysis.sections
    .map((section) => ({
      ...section,
      questions: section.fieldIds.flatMap((fieldId) => {
        const question = questionsById.get(fieldId);
        return question ? [question] : [];
      }),
    }))
    .filter((section) => section.questions.length > 0)
    .map((section, index) => ({
      id: section.id,
      index,
      title: section.title ?? i18n.public.questionnaireAnalysis.sectionFallbackTitle(index + 1),
      description: section.description,
      questions: section.questions,
    }));
}
