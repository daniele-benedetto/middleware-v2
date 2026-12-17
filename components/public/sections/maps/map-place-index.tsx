"use client";

import { Search } from "lucide-react";
import { useState } from "react";

import { i18n } from "@/lib/i18n/public";
import { getPublicMapItemAnchorId } from "@/lib/maps/href";
import { filterPlacesByTitle } from "@/lib/maps/place-navigation";
import { cn } from "@/lib/utils";

export type MapIndexPlace = { id: string; title: string; number: string };

type MapPlaceIndexProps = {
  id: string;
  hidden: boolean;
  places: MapIndexPlace[];
  selectedId: string;
  onChoose: (placeId: string) => void;
  onClose: () => void;
};

export function MapPlaceIndex({
  id,
  hidden,
  places,
  selectedId,
  onChoose,
  onClose,
}: MapPlaceIndexProps) {
  const text = i18n.public.maps;
  const [query, setQuery] = useState("");
  const visiblePlaces = filterPlacesByTitle(places, query);

  return (
    <div
      id={id}
      hidden={hidden}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="border-b border-foreground bg-background px-4 py-5 sm:px-6 lg:sticky lg:top-0 lg:z-10 lg:px-12">
        <label className="flex h-12 items-center gap-3 border border-foreground bg-surface px-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-accent">
          <Search aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.5} />
          <span className="sr-only">{text.searchLabel}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={text.searchPlaceholder(places.length)}
            className="min-w-0 flex-1 bg-transparent font-ui text-[16px] font-medium text-foreground outline-none placeholder:text-muted"
          />
        </label>
      </div>
      <nav aria-label={text.itemsListAriaLabel}>
        {visiblePlaces.length > 0 ? (
          <ol>
            {visiblePlaces.map((place) => {
              const selected = place.id === selectedId;
              return (
                <li key={place.id}>
                  <a
                    href={`#${getPublicMapItemAnchorId(place.id)}`}
                    aria-current={selected ? "location" : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      onChoose(place.id);
                    }}
                    className={cn(
                      "grid grid-cols-[3.5rem_minmax(0,1fr)] items-baseline border-b border-line-section px-4 py-5 text-foreground transition-[background,box-shadow] duration-(--motion-fast) hover:bg-surface-hover hover:shadow-(--interactive-rail-shadow) focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-accent sm:px-6 lg:px-12",
                      selected && "bg-surface-hover shadow-(--interactive-rail-shadow)",
                    )}
                  >
                    <span
                      className={cn(
                        "font-ui text-[14px] font-bold tabular-nums",
                        selected ? "text-accent" : "text-muted",
                      )}
                    >
                      {place.number}
                    </span>
                    <span className="font-heading text-[clamp(18px,1.5vw,21px)] leading-[1.2] font-extrabold tracking-[-0.015em]">
                      {place.title}
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="px-4 py-8 font-editorial text-[18px] text-body-text sm:px-6 lg:px-12">
            {text.noResults}
          </p>
        )}
      </nav>
    </div>
  );
}
