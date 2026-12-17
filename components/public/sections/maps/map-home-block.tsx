import { ArrowRight, MapPin } from "lucide-react";

import { courseVariantClasses } from "@/components/public/course-variant";
import { publicContentClassName, publicTypography } from "@/components/public/primitives";
import { StyledTitle } from "@/components/public/styled-title";
import { TrackedPublicLink } from "@/components/public/tracked-public-link";
import { i18n } from "@/lib/i18n/public";
import { publicAnalyticsEvents } from "@/lib/public/analytics";
import { cn } from "@/lib/utils";

import type { MapHomeBlock as MapHomeBlockData } from "@/components/public/home/home-view-model";
import type { MapHomeVariant } from "@/lib/server/modules/maps/schema";

const ctaClasses: Record<MapHomeVariant, string> = {
  default: "bg-foreground text-background focus-visible:outline-accent md:hover:bg-accent",
  red: "bg-foreground text-background focus-visible:outline-foreground md:hover:bg-background md:hover:text-foreground",
  black:
    "bg-accent text-background focus-visible:outline-accent md:hover:bg-background md:hover:text-foreground",
};

const markerClasses: Record<MapHomeVariant, string> = {
  default: "bg-accent",
  red: "bg-foreground",
  black: "bg-accent",
};

const pinClasses: Record<MapHomeVariant, string> = {
  default: "text-accent",
  red: "text-foreground",
  black: "text-accent",
};

const placeBorderClasses: Record<MapHomeVariant, string> = {
  default: "border-foreground",
  red: "border-cream-border-muted",
  black: "border-dark-border",
};

export function MapHomeBlock({ block }: { block: MapHomeBlockData }) {
  const { map } = block;
  const variant = courseVariantClasses[map.homeVariant];
  const text = i18n.public.maps;
  const titleId = `map-title-${block.id}`;
  const remainingPlaces = map.itemsCount - map.itemTitles.length;
  const meta = [text.kicker, text.placesCount(map.itemsCount)];

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "my-10 scroll-mt-[var(--public-issue-anchor-offset)] md:my-12",
        variant.surface,
      )}
      data-map-id={map.id}
    >
      <div className={cn(publicContentClassName, "py-10 md:py-12")}>
        <ul
          className={cn(
            "flex flex-wrap items-center gap-x-4 gap-y-2",
            publicTypography.smallKicker,
            variant.title,
          )}
        >
          {meta.map((item, index) => (
            <li key={item} className="flex items-center gap-4">
              {index > 0 ? (
                <span
                  aria-hidden
                  className={cn("size-1.5 shrink-0", markerClasses[map.homeVariant])}
                />
              ) : null}
              {item}
            </li>
          ))}
        </ul>
        <h2
          id={titleId}
          className={cn(
            publicTypography.featureArticleTitle,
            "mt-5 pb-[0.08em] text-balance md:mt-6 md:w-3/4",
            variant.title,
          )}
        >
          <StyledTitle
            title={map.title}
            titleStyled={map.titleStyled}
            primaryClassName={variant.titlePrimary}
          />
        </h2>
        {map.description ? (
          <p
            className={cn(
              publicTypography.dossierDescription,
              "mt-6 line-clamp-4 md:mt-8 md:w-3/4",
              variant.description,
            )}
          >
            {map.description}
          </p>
        ) : null}
        <ul
          aria-label={text.placesPreviewAriaLabel}
          className={cn(
            "mt-8 grid border-t sm:grid-cols-2 md:mt-10 lg:grid-cols-3",
            placeBorderClasses[map.homeVariant],
          )}
        >
          {map.itemTitles.map((title, index) => (
            <li
              key={`${title}-${index}`}
              className={cn(
                "flex items-start gap-3 border-b py-4 pr-4",
                placeBorderClasses[map.homeVariant],
              )}
            >
              <MapPin
                aria-hidden
                className={cn("mt-0.5 size-4 shrink-0", pinClasses[map.homeVariant])}
              />
              <span
                className={cn(
                  "font-ui text-[12px] leading-[1.35] font-bold tracking-[0.03em] uppercase",
                  variant.title,
                )}
              >
                {title}
              </span>
            </li>
          ))}
        </ul>
        {remainingPlaces > 0 ? (
          <p className={cn("mt-4 font-editorial text-[17px]", variant.description)}>
            {text.morePlaces(remainingPlaces)}
          </p>
        ) : null}
        <div className="mt-8 md:mt-10">
          <TrackedPublicLink
            href={map.href}
            analyticsEventName={publicAnalyticsEvents.contentCardClick}
            analyticsEventData={{
              content_type: "map",
              slug: map.slug,
              source: "issue_map",
              position: "map",
            }}
            className={cn(
              "group/cta flex min-h-12 w-full items-center justify-between gap-3 px-5 py-3 font-heading text-xs font-extrabold tracking-[0.1em] uppercase transition-colors duration-(--motion-fast) focus-visible:outline-3 focus-visible:outline-offset-4 sm:inline-flex sm:w-auto sm:justify-start sm:text-[13px]",
              ctaClasses[map.homeVariant],
            )}
          >
            {text.cta}
            <ArrowRight
              className="size-4 shrink-0 transition-transform duration-(--motion-base) motion-safe:md:group-hover/cta:translate-x-1"
              aria-hidden
            />
          </TrackedPublicLink>
        </div>
      </div>
    </section>
  );
}
