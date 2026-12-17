import { ArrowRight } from "lucide-react";

import { PublicRichText } from "@/components/public/rich-text";
import { MapPlaceLink } from "@/components/public/sections/maps/map-place-link";
import { i18n } from "@/lib/i18n/public";

import type { PublicMapItemDto } from "@/lib/server/modules/maps/dto/public";

type MapPlaceCardProps = {
  place: PublicMapItemDto;
  number: string;
  total: string;
  next: { id: string; title: string; number: string } | null;
};

export function MapPlaceCard({ place, number, total, next }: MapPlaceCardProps) {
  const text = i18n.public.maps;
  const headingId = `luogo-titolo-${place.id}`;

  return (
    <article aria-labelledby={headingId} className="flex flex-1 flex-col">
      <div className="flex-1 px-4 pt-8 pb-12 sm:px-6 lg:px-12 lg:pt-12 lg:pb-16">
        <div className="max-w-2xl">
          <p className="font-ui text-[12px] font-extrabold tracking-[0.12em] text-accent uppercase">
            {text.placeKicker(number, total)}
          </p>
          <h2
            id={headingId}
            className="mt-4 font-heading text-[clamp(30px,3vw,48px)] leading-[1.02] font-black tracking-[-0.04em] text-foreground"
          >
            {place.title}
          </h2>
          <div className="mt-6 h-0.5 bg-foreground" aria-hidden="true" />
          {place.descriptionRich ? (
            <PublicRichText value={place.descriptionRich} className="mt-7" />
          ) : null}
        </div>
      </div>
      {next ? (
        <MapPlaceLink
          placeId={next.id}
          className="group flex items-center justify-between gap-6 border-t border-foreground px-4 py-7 text-foreground transition-colors duration-(--motion-fast) hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-accent sm:px-6 lg:px-12"
        >
          <span className="flex min-w-0 flex-col gap-2">
            <span className="font-ui text-[12px] font-extrabold tracking-[0.12em] text-accent uppercase">
              {text.nextPlaceKicker(next.number)}
            </span>
            <span className="font-heading text-[clamp(22px,2vw,28px)] leading-[1.1] font-extrabold tracking-[-0.02em]">
              {next.title}
            </span>
          </span>
          <ArrowRight
            aria-hidden="true"
            className="size-7 shrink-0 transition-transform duration-(--motion-fast) group-hover:translate-x-1"
            strokeWidth={2.5}
          />
        </MapPlaceLink>
      ) : null}
    </article>
  );
}
