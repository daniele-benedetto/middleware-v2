import "server-only";

import {
  ensureQuestionnaireResponder,
  readQuestionnaireResponderTokenHash,
} from "@/lib/server/http/questionnaire-responder-cookie";
import { publicQuestionnaireProgressDtoSchema } from "@/lib/server/modules/questionnaires/dto/drafts";
import {
  publicQuestionnaireDtoSchema,
  publicQuestionnaireResponderDtoSchema,
  publicQuestionnaireResponderStatusDtoSchema,
  publicQuestionnaireSubmitDtoSchema,
} from "@/lib/server/modules/questionnaires/dto/public";
import { publicQuestionnaireProgressInputSchema } from "@/lib/server/modules/questionnaires/schema/drafts";
import {
  publicQuestionnaireSlugInputSchema,
  publicQuestionnaireIdInputSchema,
  publicQuestionnaireSubmitInputSchema,
} from "@/lib/server/modules/questionnaires/schema/public";
import { questionnaireResponsesService } from "@/lib/server/modules/questionnaires/service";
import { questionnaireDraftsService } from "@/lib/server/modules/questionnaires/service/drafts";
import { publicQuestionnairesService } from "@/lib/server/modules/questionnaires/service/public";
import { router } from "@/lib/server/trpc/init";
import {
  publicQuestionnaireProgressProcedure,
  publicQuestionnaireSubmitProcedure,
  publicReadProcedure,
  publicResponderProcedure,
} from "@/lib/server/trpc/procedures";
import { parseOutput } from "@/lib/server/validation/output";

export const publicQuestionnairesRouter = router({
  getBySlug: publicReadProcedure
    .input(publicQuestionnaireSlugInputSchema)
    .query(async ({ input }) => {
      return parseOutput(
        await publicQuestionnairesService.getBySlug(input.slug),
        publicQuestionnaireDtoSchema,
      );
    }),
  initializeResponder: publicResponderProcedure.mutation(({ ctx }) => {
    ensureQuestionnaireResponder(ctx.request, ctx.responseHeaders);
    return parseOutput({ initialized: true }, publicQuestionnaireResponderDtoSchema);
  }),
  status: publicReadProcedure
    .input(publicQuestionnaireIdInputSchema)
    .query(async ({ ctx, input }) => {
      const responder = ensureQuestionnaireResponder(ctx.request, ctx.responseHeaders, {
        refresh: true,
      });
      return parseOutput(
        {
          hasResponded: await questionnaireResponsesService.hasResponded(
            input.questionnaireId,
            responder.tokenHash,
          ),
        },
        publicQuestionnaireResponderStatusDtoSchema,
      );
    }),
  saveProgress: publicQuestionnaireProgressProcedure
    .input(publicQuestionnaireProgressInputSchema)
    .mutation(async ({ ctx, input }) => {
      const anonymousTokenHash = readQuestionnaireResponderTokenHash(ctx.request);
      const result = anonymousTokenHash
        ? await questionnaireDraftsService.saveProgress({ ...input, anonymousTokenHash })
        : { saved: false };
      return parseOutput(result, publicQuestionnaireProgressDtoSchema);
    }),
  submit: publicQuestionnaireSubmitProcedure
    .input(publicQuestionnaireSubmitInputSchema)
    .mutation(async ({ ctx, input }) => {
      const responder = ensureQuestionnaireResponder(ctx.request, ctx.responseHeaders);
      return parseOutput(
        await questionnaireResponsesService.submit({
          questionnaireId: input.questionnaireId,
          anonymousTokenHash: responder.tokenHash,
          answers: input.answers,
        }),
        publicQuestionnaireSubmitDtoSchema,
      );
    }),
});
