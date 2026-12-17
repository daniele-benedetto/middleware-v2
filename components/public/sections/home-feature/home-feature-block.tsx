import { PublicMetaRail } from "@/components/public/compounds/public-meta-rail";
import { publicInteraction, publicTypography } from "@/components/public/primitives";
import { getNarrativeVariantClasses } from "@/components/public/sections/dossier/dossier-variant";
import { homeFeatureVariantClasses } from "@/components/public/sections/home-feature/home-feature-variant";
import { StyledTitle } from "@/components/public/styled-title";
import { TrackedPublicLink } from "@/components/public/tracked-public-link";
import { publicAnalyticsEvents } from "@/lib/public/analytics";
import { cn } from "@/lib/utils";

import type { IssueHomeVariant, IssueTitleStyled } from "@/lib/server/modules/issues/schema";
import type { ReactNode } from "react";

export type HomeFeatureLink = {
  href: string;
  analytics: { contentType: string; slug: string; source: string; position: string };
};

export type HomeFeaturePanelFit = "fill" | "top" | "center";

export type HomeFeaturePanel = {
  fit: HomeFeaturePanelFit;
  content: ReactNode;
};

type HomeFeatureBlockProps = {
  titleId: string;
  variant: IssueHomeVariant;
  meta: string[];
  title: string;
  titleStyled: IssueTitleStyled | null;
  lede: string | null;
  link: HomeFeatureLink;
  panel: HomeFeaturePanel | null;
  dataAttributes: Record<`data-${string}`, string>;
  children?: ReactNode;
};

const contentPaddingClassName = "px-5 py-5 sm:px-6 sm:py-6 md:p-8 lg:p-9";

const panelFitClasses: Record<HomeFeaturePanelFit, string> = {
  fill: "relative min-h-70 overflow-hidden sm:min-h-76 md:min-h-full",
  top: cn("flex items-start", contentPaddingClassName),
  center: cn("flex items-center", contentPaddingClassName),
};

const metaToneClasses: Record<IssueHomeVariant, { text: string; separator: string }> = {
  default: { text: "text-muted", separator: "bg-accent" },
  red: { text: "text-cream-muted", separator: "bg-foreground" },
  black: { text: "text-dark-muted", separator: "bg-accent" },
};

export function HomeFeatureBlock({
  titleId,
  variant,
  meta,
  title,
  titleStyled,
  lede,
  link,
  panel,
  dataAttributes,
  children,
}: HomeFeatureBlockProps) {
  const narrative = getNarrativeVariantClasses(variant);
  const showBorder = variant === "default";
  const metaTone = metaToneClasses[variant];

  return (
    <section className="py-10 md:py-12" {...dataAttributes}>
      <div className="w-full md:mx-auto md:max-w-384 md:px-12">
        <TrackedPublicLink
          href={link.href}
          aria-labelledby={titleId}
          analyticsEventName={publicAnalyticsEvents.contentCardClick}
          analyticsEventData={{
            content_type: link.analytics.contentType,
            slug: link.analytics.slug,
            source: link.analytics.source,
            position: link.analytics.position,
          }}
          className={cn(
            publicInteraction.cardBaseNoRail,
            "grid",
            panel && "md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]",
            narrative.section,
            showBorder && "border-l border-foreground",
          )}
        >
          <article className={cn("min-w-0", contentPaddingClassName)}>
            <h2 id={titleId} className={publicTypography.featureArticleTitle}>
              <StyledTitle
                title={title}
                titleStyled={titleStyled}
                primaryClassName={narrative.titlePrimary}
              />
            </h2>
            {lede ? (
              <p
                className={cn(
                  "mt-6 line-clamp-5",
                  publicTypography.dossierSummary,
                  narrative.excerpt,
                )}
              >
                {lede}
              </p>
            ) : null}
            {children}
            <div className="mt-7">
              <PublicMetaRail
                items={meta.map((label, index) => ({ key: `${index}-${label}`, label }))}
                className={cn(
                  "flex flex-wrap items-center gap-3 font-heading text-[13px] font-semibold sm:text-[14px]",
                  metaTone.text,
                )}
                separatorClassName={metaTone.separator}
              />
            </div>
          </article>
          {panel ? (
            <div
              aria-hidden
              className={cn(
                "min-w-0",
                panelFitClasses[panel.fit],
                showBorder &&
                  cn(
                    "border-t md:border-t-0 md:border-l",
                    homeFeatureVariantClasses[variant].border,
                  ),
              )}
            >
              {panel.content}
            </div>
          ) : null}
        </TrackedPublicLink>
      </div>
    </section>
  );
}
