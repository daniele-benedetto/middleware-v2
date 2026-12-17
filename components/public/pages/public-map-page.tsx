import { PublicMetaRail, PublicPageHero } from "@/components/public/compounds";
import { publicContentClassName } from "@/components/public/primitives";
import { PublicRichText } from "@/components/public/rich-text";
import { MapExplorer } from "@/components/public/sections/maps/map-explorer";
import { i18n } from "@/lib/i18n/public";
import { formatIssueMonthYearLong } from "@/lib/public/format/issue";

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

export function PublicMapPage({ map }: { map: PublicMapDetailDto }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex flex-1 flex-col bg-background font-heading text-foreground focus:outline-none"
    >
      <article>
        <PublicPageHero
          as="header"
          title={map.title}
          titleStyled={map.titleStyled}
          backgroundCode="MW"
          meta={<MapMetaRail map={map} />}
        />
        <div
          className="pt-10 pb-20 sm:pt-14 sm:pb-28 lg:pt-16 lg:pb-32"
          data-page-reveal="body"
          style={{ "--page-reveal-delay": "620ms" } as CSSProperties}
        >
          {map.descriptionRich ? (
            <div className={`${publicContentClassName} mb-10 flex justify-center md:mb-14`}>
              <PublicRichText value={map.descriptionRich} className="w-full max-w-3xl" />
            </div>
          ) : null}
          <div className="w-full md:mx-auto md:max-w-384 md:px-12">
            <MapExplorer map={map} />
          </div>
        </div>
      </article>
    </main>
  );
}
