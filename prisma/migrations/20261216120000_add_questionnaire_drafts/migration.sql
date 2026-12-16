-- CreateTable
CREATE TABLE "questionnaire_drafts" (
    "id" TEXT NOT NULL,
    "questionnaireId" TEXT NOT NULL,
    "anonymousTokenHash" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "answeredCount" INTEGER NOT NULL,
    "totalCount" INTEGER NOT NULL,
    "currentStepIndex" INTEGER NOT NULL,
    "furthestStepIndex" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "questionnaire_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "questionnaire_drafts_questionnaireId_lastSeenAt_idx" ON "questionnaire_drafts"("questionnaireId", "lastSeenAt");

-- CreateIndex
CREATE UNIQUE INDEX "questionnaire_drafts_questionnaireId_anonymousTokenHash_key" ON "questionnaire_drafts"("questionnaireId", "anonymousTokenHash");

-- AddForeignKey
ALTER TABLE "questionnaire_drafts" ADD CONSTRAINT "questionnaire_drafts_questionnaireId_fkey" FOREIGN KEY ("questionnaireId") REFERENCES "questionnaires"("id") ON DELETE CASCADE ON UPDATE CASCADE;

