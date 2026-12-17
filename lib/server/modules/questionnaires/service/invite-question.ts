import "server-only";

import { QUESTIONNAIRE_INVITE_PREVIEW_OPTION_LIMIT } from "@/lib/server/modules/questionnaires/dto/invite";
import { QUESTIONNAIRE_OTHER_DEFAULT_LABEL } from "@/lib/server/modules/questionnaires/schema/definition";

import type { PublicQuestionnaireInviteQuestionDto } from "@/lib/server/modules/questionnaires/dto/invite";
import type {
  QuestionnaireDefinition,
  QuestionnaireField,
} from "@/lib/server/modules/questionnaires/schema";

type PreviewSource = {
  selection: PublicQuestionnaireInviteQuestionDto["selection"];
  options: string[];
};

function toPreviewSource(field: QuestionnaireField): PreviewSource | null {
  if (field.type === "boolean") {
    return { selection: "single", options: [field.trueLabel, field.falseLabel] };
  }
  if (field.type !== "singleChoice" && field.type !== "multipleChoice") return null;

  const options = field.options
    .filter((option) => option.visibleWhen === undefined)
    .map((option) => option.label);
  const withOther = field.allowOther
    ? [...options, field.otherLabel ?? QUESTIONNAIRE_OTHER_DEFAULT_LABEL]
    : options;

  return {
    selection: field.type === "singleChoice" ? "single" : "multiple",
    options: withOther,
  };
}

function listUnconditionalFields(definition: QuestionnaireDefinition) {
  return definition.steps
    .filter((step) => step.visibleWhen === undefined)
    .flatMap((step) => step.fields.filter((field) => field.visibleWhen === undefined));
}

export function toQuestionnaireInviteQuestion(
  definition: QuestionnaireDefinition,
): PublicQuestionnaireInviteQuestionDto | null {
  for (const field of listUnconditionalFields(definition)) {
    const source = toPreviewSource(field);
    if (!source || source.options.length === 0) continue;

    const options = source.options.slice(0, QUESTIONNAIRE_INVITE_PREVIEW_OPTION_LIMIT);
    return {
      label: field.label,
      selection: source.selection,
      options,
      moreOptionsCount: source.options.length - options.length,
    };
  }

  return null;
}
