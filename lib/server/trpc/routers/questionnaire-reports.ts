import "server-only";
import { z } from "zod";

import {
  questionnaireFigureFieldsDtoSchema,
  questionnaireReportDtoSchema,
  questionnaireReportEditorDtoSchema,
} from "@/lib/server/modules/questionnaire-reports/dto";
import { questionnaireResolvedFigureSchema } from "@/lib/server/modules/questionnaire-reports/dto/figure-data";
import { publicQuestionnaireReportTeaserDtoSchema } from "@/lib/server/modules/questionnaire-reports/dto/public";
import { questionnaireReportsPolicy } from "@/lib/server/modules/questionnaire-reports/policy";
import {
  previewQuestionnaireFigureInputSchema,
  questionnaireReportIdInputSchema,
  saveQuestionnaireReportInputSchema,
} from "@/lib/server/modules/questionnaire-reports/schema";
import { cmsQuestionnaireReportsService } from "@/lib/server/modules/questionnaire-reports/service/cms";
import { publicQuestionnaireReportsService } from "@/lib/server/modules/questionnaire-reports/service/public";
import { router } from "@/lib/server/trpc/init";
import { auditMiddleware } from "@/lib/server/trpc/middlewares/audit";
import { requireRoleMiddleware } from "@/lib/server/trpc/middlewares/require-role";
import {
  protectedProcedure,
  publishProcedure,
  sensitiveWriteProcedure,
  writeProcedure,
} from "@/lib/server/trpc/procedures";
import { successOutputSchema } from "@/lib/server/trpc/schemas/result";
import { parseOutput } from "@/lib/server/validation/output";

const role = requireRoleMiddleware(questionnaireReportsPolicy.allowedRoles);
const saveInput = questionnaireReportIdInputSchema.extend({
  data: saveQuestionnaireReportInputSchema,
});

function audit(action: string) {
  return auditMiddleware<{ questionnaireId: string }>((input) => ({
    action,
    resource: "questionnaireReports",
    resourceId: input.questionnaireId,
  }));
}

const teasersInput = z.object({ questionnaireIds: z.array(z.string().uuid()).max(50) });

export const questionnaireReportsRouter = router({
  getPublishedTeasers: protectedProcedure
    .use(role)
    .input(teasersInput)
    .query(async ({ input }) =>
      parseOutput(
        await publicQuestionnaireReportsService.getPublishedTeasersByQuestionnaireIds(
          input.questionnaireIds,
        ),
        z.array(publicQuestionnaireReportTeaserDtoSchema),
      ),
    ),
  getEditor: protectedProcedure
    .use(role)
    .input(questionnaireReportIdInputSchema)
    .query(async ({ input }) =>
      parseOutput(
        await cmsQuestionnaireReportsService.getEditor(input.questionnaireId),
        questionnaireReportEditorDtoSchema,
      ),
    ),
  listFigureFields: protectedProcedure
    .use(role)
    .input(questionnaireReportIdInputSchema)
    .query(async ({ input }) =>
      parseOutput(
        await cmsQuestionnaireReportsService.listFigureFields(input.questionnaireId),
        questionnaireFigureFieldsDtoSchema,
      ),
    ),
  previewFigure: protectedProcedure
    .use(role)
    .input(previewQuestionnaireFigureInputSchema)
    .query(async ({ input }) =>
      parseOutput(
        await cmsQuestionnaireReportsService.previewFigure(input.questionnaireId, input.spec),
        questionnaireResolvedFigureSchema,
      ),
    ),
  save: writeProcedure
    .use(role)
    .input(saveInput)
    .use(audit("update"))
    .mutation(async ({ input }) =>
      parseOutput(
        await cmsQuestionnaireReportsService.save(input.questionnaireId, input.data),
        questionnaireReportDtoSchema,
      ),
    ),
  publish: publishProcedure
    .use(role)
    .input(questionnaireReportIdInputSchema)
    .use(audit("publish"))
    .mutation(async ({ input }) =>
      parseOutput(
        await cmsQuestionnaireReportsService.publish(input.questionnaireId),
        questionnaireReportDtoSchema,
      ),
    ),
  unpublish: writeProcedure
    .use(role)
    .input(questionnaireReportIdInputSchema)
    .use(audit("unpublish"))
    .mutation(async ({ input }) =>
      parseOutput(
        await cmsQuestionnaireReportsService.unpublish(input.questionnaireId),
        questionnaireReportDtoSchema,
      ),
    ),
  delete: sensitiveWriteProcedure
    .use(role)
    .input(questionnaireReportIdInputSchema)
    .use(audit("delete"))
    .mutation(async ({ input }) => {
      await cmsQuestionnaireReportsService.delete(input.questionnaireId);
      return parseOutput({ success: true }, successOutputSchema);
    }),
});
