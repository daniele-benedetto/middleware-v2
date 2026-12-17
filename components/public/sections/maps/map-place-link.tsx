"use client";

import { createContext, use } from "react";

import { getPublicMapItemAnchorId } from "@/lib/maps/href";

import type { ReactNode } from "react";

export const MapPlaceSelectContext = createContext<(placeId: string) => void>(() => undefined);

export function MapPlaceLink({
  placeId,
  className,
  children,
}: {
  placeId: string;
  className?: string;
  children: ReactNode;
}) {
  const selectPlace = use(MapPlaceSelectContext);

  return (
    <a
      href={`#${getPublicMapItemAnchorId(placeId)}`}
      className={className}
      onClick={(event) => {
        event.preventDefault();
        selectPlace(placeId);
      }}
    >
      {children}
    </a>
  );
}
