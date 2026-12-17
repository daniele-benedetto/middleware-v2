"use client";

import { useCallback, useId, useMemo, useRef, useState } from "react";

import { MapCanvas } from "@/components/public/sections/maps/map-canvas";
import { MapExplorerToolbar } from "@/components/public/sections/maps/map-explorer-toolbar";
import { MapPlaceIndex } from "@/components/public/sections/maps/map-place-index";
import { MapPlaceSelectContext } from "@/components/public/sections/maps/map-place-link";
import { useMapPlaceSelection } from "@/components/public/sections/maps/use-map-place-selection";
import { getPublicMapItemAnchorId } from "@/lib/maps/href";
import { formatPlaceNumber, getAdjacentPlaceId } from "@/lib/maps/place-navigation";

import type { MapCanvasPlace } from "@/components/public/sections/maps/map-canvas";
import type { ReactNode } from "react";

export type MapExplorerCard = { id: string; content: ReactNode };

type MapExplorerProps = {
  title: string;
  places: MapCanvasPlace[];
  cards: MapExplorerCard[];
};

const DESKTOP_QUERY = "(min-width: 1024px)";

function revealPanelStart(panel: HTMLElement | null) {
  if (!panel) return;
  if (window.matchMedia(DESKTOP_QUERY).matches) {
    panel.scrollTo({ top: 0 });
    return;
  }
  if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: "start" });
}

export function MapExplorer({ title, places, cards }: MapExplorerProps) {
  const placeIds = useMemo(() => places.map((place) => place.id), [places]);
  const explorerRef = useRef<HTMLDivElement>(null);
  const revealExplorer = useCallback(() => {
    explorerRef.current?.scrollIntoView({ block: "start" });
  }, []);
  const [selectedId, select] = useMapPlaceSelection(placeIds, revealExplorer);
  const [indexOpen, setIndexOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const indexId = useId();
  const total = formatPlaceNumber(places.length, places.length);
  const position = formatPlaceNumber(Math.max(0, placeIds.indexOf(selectedId)) + 1, places.length);

  const choosePlace = useCallback(
    (placeId: string) => {
      select(placeId);
      setIndexOpen(false);
      revealPanelStart(panelRef.current);
    },
    [select],
  );

  function step(direction: 1 | -1) {
    const placeId = getAdjacentPlaceId(placeIds, selectedId, direction);
    if (placeId) choosePlace(placeId);
  }

  function toggleIndex() {
    setIndexOpen((open) => !open);
    revealPanelStart(panelRef.current);
  }

  return (
    <MapPlaceSelectContext value={choosePlace}>
      <div
        ref={explorerRef}
        className="flex scroll-mt-(--public-issue-chrome-height) flex-col border-t border-foreground lg:grid lg:border-b lg:min-h-0 lg:flex-1 lg:grid-cols-[2fr_3fr]"
      >
        <div className="sticky top-(--public-issue-chrome-height) z-20 isolate h-[42svh] min-h-60 border-b border-foreground bg-(--map-ground) lg:relative lg:top-auto lg:order-2 lg:h-auto lg:min-h-0 lg:border-b-0 lg:border-l">
          <MapCanvas
            label={title}
            places={places}
            selectedId={selectedId}
            onSelectPlace={choosePlace}
          />
        </div>
        <div className="flex flex-col lg:order-1 lg:min-h-0">
          <MapExplorerToolbar
            className="sticky bottom-0 z-30 order-last border-t border-foreground pb-[env(safe-area-inset-bottom)] lg:static lg:order-first lg:border-t-0 lg:border-b lg:pb-0"
            indexOpen={indexOpen}
            indexId={indexId}
            position={position}
            total={total}
            onToggleIndex={toggleIndex}
            onPrevious={() => step(-1)}
            onNext={() => step(1)}
          />
          <div
            ref={panelRef}
            className="scroll-mt-[calc(var(--public-issue-chrome-height)+42svh)] lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:overscroll-contain"
          >
            <div hidden={indexOpen} className="lg:flex lg:flex-1 lg:flex-col">
              {cards.map((card) => (
                <div
                  key={card.id}
                  id={getPublicMapItemAnchorId(card.id)}
                  hidden={card.id !== selectedId}
                  className="lg:flex lg:flex-1 lg:flex-col"
                >
                  {card.content}
                </div>
              ))}
            </div>
            <MapPlaceIndex
              id={indexId}
              hidden={!indexOpen}
              places={places}
              selectedId={selectedId}
              onChoose={choosePlace}
              onClose={() => setIndexOpen(false)}
            />
          </div>
        </div>
      </div>
    </MapPlaceSelectContext>
  );
}
