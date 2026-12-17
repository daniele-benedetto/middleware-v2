-- CreateEnum
CREATE TYPE "QuestionnaireReportStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "questionnaire_reports" (
    "id" TEXT NOT NULL,
    "questionnaireId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleStyled" JSONB,
    "lede" TEXT,
    "contentRich" JSONB NOT NULL,
    "keyFigures" JSONB NOT NULL DEFAULT '[]',
    "homeVariant" TEXT NOT NULL DEFAULT 'black',
    "status" "QuestionnaireReportStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "questionnaire_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "questionnaire_reports_questionnaireId_key" ON "questionnaire_reports"("questionnaireId");

-- CreateIndex
CREATE INDEX "questionnaire_reports_status_publishedAt_idx" ON "questionnaire_reports"("status", "publishedAt");

-- AddForeignKey
ALTER TABLE "questionnaire_reports" ADD CONSTRAINT "questionnaire_reports_questionnaireId_fkey" FOREIGN KEY ("questionnaireId") REFERENCES "questionnaires"("id") ON DELETE CASCADE ON UPDATE CASCADE;
