import { PublicMetaRail, PublicPageHero } from "@/components/public/compounds";
import { getPageHeroTitleClassName } from "@/components/public/primitives";
import { PublicRichTextInline } from "@/components/public/rich-text";
import { MapExplorer } from "@/components/public/sections/maps/map-explorer";
import { MapPlaceCard } from "@/components/public/sections/maps/map-place-card";
import { i18n } from "@/lib/i18n/public";
import { formatPlaceNumber } from "@/lib/maps/place-navigation";
import { formatIssueMonthYearLong } from "@/lib/public/format/issue";
import { extractPlainText } from "@/lib/rich-text/plain-text";

import type { MapCanvasPlace } from "@/components/public/sections/maps/map-canvas";
import type { MapExplorerCard } from "@/components/public/sections/maps/map-explorer";
import type { PublicMapDetailDto } from "@/lib/server/modules/maps/dto/public";
import type { CSSProperties } from "react";

function MapMetaRail({ map }: { map: PublicMapDetailDto }) {
  const text = i18n.public.maps;
  return (
    <PublicMetaRail
      items={[
        { key: "kind", label: text.kicker },
        { key: "places", label: text.placesCount(map.items.length) },
        {
          key: "updated",
          label: text.updatedOn(formatIssueMonthYearLong(map.updatedAt)),
          dateTime: map.updatedAt,
        },
      ]}
    />
  );
}

function toCanvasPlaces(map: PublicMapDetailDto): MapCanvasPlace[] {
  return map.items.map((item, index) => ({
    id: item.id,
    title: item.title,
    number: formatPlaceNumber(index + 1, map.items.length),
    latitude: item.latitude,
    longitude: item.longitude,
  }));
}

function toPlaceCards(map: PublicMapDetailDto): MapExplorerCard[] {
  const total = map.items.length;
  return map.items.map((item, index) => {
    const nextIndex = (index + 1) % total;
    const nextItem = total > 1 ? map.items[nextIndex] : undefined;
    return {
      id: item.id,
      content: (
        <MapPlaceCard
          place={item}
          number={formatPlaceNumber(index + 1, total)}
          total={formatPlaceNumber(total, total)}
          next={
            nextItem
              ? {
                  id: nextItem.id,
                  title: nextItem.title,
                  number: formatPlaceNumber(nextIndex + 1, total),
                }
              : null
          }
        />
      ),
    };
  });
}

export function PublicMapPage({ map }: { map: PublicMapDetailDto }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex flex-1 flex-col bg-background font-heading text-foreground focus:outline-none"
    >
      <PublicPageHero
        as="header"
        title={map.title}
        titleStyled={map.titleStyled}
        titleTypographyClassName={getPageHeroTitleClassName(map.title)}
        backgroundPictogramSrc="/brand/middleware-icon-map-red.png"
        description={
          extractPlainText(map.descriptionRich) ? (
            <PublicRichTextInline value={map.descriptionRich} />
          ) : undefined
        }
        meta={<MapMetaRail map={map} />}
      />
      <div
        className="flex flex-col lg:h-[calc(100svh-var(--public-issue-chrome-height)-80px)] lg:min-h-130"
        data-page-reveal="body"
        style={{ "--page-reveal-delay": "620ms" } as CSSProperties}
      >
        <MapExplorer title={map.title} places={toCanvasPlaces(map)} cards={toPlaceCards(map)} />
      </div>
    </main>
  );
}
