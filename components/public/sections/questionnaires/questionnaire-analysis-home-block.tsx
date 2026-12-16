"use client";

import { useId, useRef, useState } from "react";

import { courseVariantClasses } from "@/components/public/course-variant";
import { publicTypography } from "@/components/public/primitives";
import { AnalysisSectionNav } from "@/components/public/sections/questionnaires/analysis-section-nav";
import { AnalysisSectionPanel } from "@/components/public/sections/questionnaires/analysis-section-panel";
import {
  revealActiveNavItem,
  scrollPanelIntoView,
} from "@/components/public/sections/questionnaires/analysis-section-scroll";
import { buildAnalysisSections } from "@/components/public/sections/questionnaires/analysis-sections";
import { StyledTitle } from "@/components/public/styled-title";
import { i18n } from "@/lib/i18n/public";
import { extractPlainText } from "@/lib/rich-text/plain-text";
import { cn } from "@/lib/utils";

import type { QuestionnaireAnalysisHomeBlock as QuestionnaireAnalysisHomeBlockData } from "@/components/public/home/home-view-model";

export function QuestionnaireAnalysisHomeBlock({
  block,
}: {
  block: QuestionnaireAnalysisHomeBlockData;
}) {
  const analysis = block.questionnaireAnalysis;
  const sections = buildAnalysisSections(analysis);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const panelId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const navListRef = useRef<HTMLOListElement>(null);
  const activeSection = sections.find((section) => section.id === selectedSectionId) ?? sections[0];
  const description = extractPlainText(analysis.descriptionRich);
  const variant = courseVariantClasses[analysis.homeVariant];

  function revealSelection() {
    const panel = panelRef.current;
    const list = navListRef.current;
    const nav = list?.closest<HTMLElement>("[data-analysis-section-nav]");
    if (!panel || !list || !nav) return;
    revealActiveNavItem(list);
    scrollPanelIntoView(panel, nav);
  }

  function selectSection(sectionId: string) {
    const section = sections.find((candidate) => candidate.id === sectionId);
    if (!section) return;
    setSelectedSectionId(sectionId);
    setAnnouncement(i18n.public.questionnaireAnalysis.sectionResultsAnnouncement(section.title));
    window.requestAnimationFrame(revealSelection);
  }

  if (!activeSection) return null;

  return (
    <section
      className="scroll-mt-[var(--public-issue-anchor-offset)] py-10 md:py-12"
      data-questionnaire-id={analysis.id}
    >
      <div className="w-full md:mx-auto md:max-w-384 md:px-12">
        <div className="border-y border-foreground md:border">
          <header
            className={cn(
              variant.surface,
              variant.border,
              "border-b px-4 py-10 sm:px-6 md:p-8 lg:p-10",
            )}
          >
            <h2
              className={cn(
                publicTypography.featureArticleTitle,
                variant.title,
                "w-full max-w-none",
              )}
            >
              <StyledTitle
                title={analysis.title}
                titleStyled={analysis.titleStyled}
                primaryClassName={variant.titlePrimary}
              />
            </h2>
            {description ? (
              <p
                className={cn(
                  "mt-5 w-full max-w-[72ch]",
                  publicTypography.dossierDescription,
                  variant.description,
                )}
              >
                {description}
              </p>
            ) : null}
          </header>
          <div className="grid md:grid-cols-[minmax(240px,1fr)_minmax(0,2fr)]">
            <AnalysisSectionNav
              sections={sections}
              activeSectionId={activeSection.id}
              panelId={panelId}
              listRef={navListRef}
              onSelect={selectSection}
            />
            <AnalysisSectionPanel
              key={activeSection.id}
              section={activeSection}
              sectionCount={sections.length}
              panelId={panelId}
              panelRef={panelRef}
            />
          </div>
          <p aria-live="polite" className="sr-only">
            {announcement}
          </p>
        </div>
      </div>
    </section>
  );
}
