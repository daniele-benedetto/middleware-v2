"use client";

import { useCallback, useEffect, useState } from "react";

import { getPublicMapItemAnchorId, getPublicMapItemIdFromHash } from "@/lib/maps/href";

function writeSelectionToUrl(placeId: string) {
  const url = new URL(window.location.href);
  url.hash = getPublicMapItemAnchorId(placeId);
  window.history.replaceState(window.history.state, "", url);
}

export function useMapPlaceSelection(placeIds: readonly string[], onHashSelection: () => void) {
  const [selectedId, setSelectedId] = useState(placeIds[0] ?? "");

  useEffect(() => {
    function syncFromHash() {
      const placeId = getPublicMapItemIdFromHash(window.location.hash);
      if (!placeId || !placeIds.includes(placeId)) return;
      setSelectedId(placeId);
      onHashSelection();
    }
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, [placeIds, onHashSelection]);

  const select = useCallback((placeId: string) => {
    setSelectedId(placeId);
    writeSelectionToUrl(placeId);
  }, []);

  return [selectedId, select] as const;
}
