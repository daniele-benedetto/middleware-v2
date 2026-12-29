import "server-only";

import { ApiError } from "@/lib/server/http/api-error";
import { issueTitleStyledSchema } from "@/lib/server/modules/issues/schema";
import { publicQuestionnairesRepository } from "@/lib/server/modules/questionnaires/repository/public";
import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema";
import { toPublicQuestionnaireInvite } from "@/lib/server/modules/questionnaires/service/invite";

import type { PublicQuestionnaireDto } from "@/lib/server/modules/questionnaires/dto/public";

export const publicQuestionnairesService = {
  async getBySlug(slug: string): Promise<PublicQuestionnaireDto> {
    const questionnaire = await publicQuestionnairesRepository.getBySlug(slug);

    if (!questionnaire) {
      throw new ApiError(404, "NOT_FOUND", "Questionnaire not found");
    }

    const definition = questionnaireDefinitionSchema.safeParse(questionnaire.definition);
    if (!definition.success) {
      throw new ApiError(500, "INTERNAL_ERROR", "Questionnaire definition is invalid");
    }

    return {
      id: questionnaire.id,
      title: questionnaire.title,
      titleStyled: issueTitleStyledSchema.nullable().catch(null).parse(questionnaire.titleStyled),
      slug: questionnaire.slug,
      descriptionRich: questionnaire.descriptionRich,
      definition: definition.data,
      isClosed: questionnaire.status === "CLOSED",
    };
  },
  async getOpenInvitesByIds(ids: string[]) {
    const records = await publicQuestionnairesRepository.getOpenInvitesByIds(ids);
    return records
      .map(toPublicQuestionnaireInvite)
      .filter((invite): invite is NonNullable<typeof invite> => invite !== null);
  },
};
