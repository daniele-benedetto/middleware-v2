"use client";

import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { i18n } from "@/lib/i18n/public";
import { modenaComuneMaxBounds } from "@/lib/server/modules/maps/boundary/modena-comune";

import type { ReactNode, RefObject } from "react";

type Leaflet = typeof import("leaflet");
type LeafletMap = import("leaflet").Map;
type LeafletMarker = import("leaflet").Marker;
type FitBoundsOptions = import("leaflet").FitBoundsOptions;

export type MapCanvasPlace = {
  id: string;
  title: string;
  number: string;
  latitude: string;
  longitude: string;
};

type MapCanvasProps = {
  label: string;
  places: MapCanvasPlace[];
  selectedId: string;
  onSelectPlace: (placeId: string) => void;
};

const FIT_OPTIONS: FitBoundsOptions = { padding: [48, 48], maxZoom: 15 };
const PAN_INSIDE_PADDING: [number, number] = [72, 72];
const COARSE_POINTER_QUERY = "(pointer: coarse)";
const PINCH_WHEEL_STEP = 30;

function createPinElement(place: MapCanvasPlace) {
  const pin = document.createElement("span");
  pin.className = "public-map-pin";
  const dot = document.createElement("span");
  dot.className = "public-map-pin__dot";
  dot.textContent = place.number;
  const label = document.createElement("span");
  label.className = "public-map-pin__label";
  label.textContent = place.title;
  pin.append(dot, label);
  return pin;
}

function createMarker(L: Leaflet, place: MapCanvasPlace, onSelect: (placeId: string) => void) {
  const icon = L.divIcon({
    className: "public-map-pin-icon",
    html: createPinElement(place),
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
  return L.marker([Number(place.latitude), Number(place.longitude)], {
    icon,
    title: place.title,
    alt: place.title,
    riseOnHover: true,
  }).on("click", () => onSelect(place.id));
}

function enableTwoFingerTouchPan(container: HTMLElement, leafletMap: LeafletMap) {
  const handleTouchStart = (event: TouchEvent) => {
    if (event.touches.length >= 2) leafletMap.dragging.enable();
  };
  const handleTouchEnd = () => leafletMap.dragging.disable();
  container.addEventListener("touchstart", handleTouchStart, { capture: true, passive: true });
  container.addEventListener("touchend", handleTouchEnd, { passive: true });
  container.addEventListener("touchcancel", handleTouchEnd, { passive: true });
  return () => {
    container.removeEventListener("touchstart", handleTouchStart, { capture: true });
    container.removeEventListener("touchend", handleTouchEnd);
    container.removeEventListener("touchcancel", handleTouchEnd);
  };
}

function enableTrackpadPinchZoom(container: HTMLElement, leafletMap: LeafletMap) {
  let accumulatedDelta = 0;
  const handleWheel = (event: WheelEvent) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    accumulatedDelta += event.deltaY;
    if (Math.abs(accumulatedDelta) < PINCH_WHEEL_STEP) return;
    const zoomStep = accumulatedDelta < 0 ? 1 : -1;
    accumulatedDelta = 0;
    leafletMap.setZoomAround(
      leafletMap.mouseEventToContainerPoint(event),
      leafletMap.getZoom() + zoomStep,
    );
  };
  container.addEventListener("wheel", handleWheel, { passive: false });
  return () => container.removeEventListener("wheel", handleWheel);
}

function markSelectedMarker(markers: Map<string, LeafletMarker>, selectedId: string) {
  markers.forEach((marker, placeId) => {
    const selected = placeId === selectedId;
    const pin = marker.getElement()?.querySelector<HTMLElement>(".public-map-pin");
    if (selected) pin?.setAttribute("data-selected", "true");
    else pin?.removeAttribute("data-selected");
    marker.setZIndexOffset(selected ? 1000 : 0);
  });
}

function useLazyInitialization(viewportRef: RefObject<HTMLDivElement | null>) {
  const [shouldInitialize, setShouldInitialize] = useState(false);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    if (!("IntersectionObserver" in window)) {
      const frameId = requestAnimationFrame(() => setShouldInitialize(true));
      return () => cancelAnimationFrame(frameId);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setShouldInitialize(true);
        observer.disconnect();
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [viewportRef]);

  return shouldInitialize;
}

function MapControlButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-11 items-center justify-center text-foreground transition-colors duration-(--motion-fast) hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-accent"
    >
      {children}
    </button>
  );
}

export function MapCanvas({ label, places, selectedId, onSelectPlace }: MapCanvasProps) {
  const text = i18n.public.maps;
  const viewportRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef(new Map<string, LeafletMarker>());
  const selectedIdRef = useRef(selectedId);
  const [ready, setReady] = useState(false);
  const [hasError, setHasError] = useState(false);
  const shouldInitialize = useLazyInitialization(viewportRef);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    if (!shouldInitialize) return;
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let cleanup = () => undefined;

    void import("./load-leaflet")
      .then(({ loadLeaflet }) => loadLeaflet())
      .then((L) => {
        if (cancelled) return;

        const isCoarsePointer = window.matchMedia(COARSE_POINTER_QUERY).matches;
        const leafletMap = L.map(container, {
          center: [44.6458885, 10.9255707],
          zoom: 13,
          maxBounds: [
            [modenaComuneMaxBounds[0][1], modenaComuneMaxBounds[0][0]],
            [modenaComuneMaxBounds[1][1], modenaComuneMaxBounds[1][0]],
          ],
          maxBoundsViscosity: 1,
          dragging: !isCoarsePointer,
          scrollWheelZoom: false,
          zoomControl: false,
        });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: text.attribution,
          maxZoom: 19,
        }).addTo(leafletMap);

        const removeTouchPan = isCoarsePointer
          ? enableTwoFingerTouchPan(container, leafletMap)
          : () => undefined;
        const removePinchZoom = enableTrackpadPinchZoom(container, leafletMap);
        const resizeObserver = new ResizeObserver(() => leafletMap.invalidateSize());
        resizeObserver.observe(container);

        const markers = places.map((place) => createMarker(L, place, onSelectPlace));
        markers.forEach((marker) => marker.addTo(leafletMap));
        markersRef.current = new Map(places.map((place, index) => [place.id, markers[index]]));
        leafletMapRef.current = leafletMap;

        leafletMap.fitBounds(L.featureGroup(markers).getBounds(), FIT_OPTIONS);
        markSelectedMarker(markersRef.current, selectedIdRef.current);
        setReady(true);

        cleanup = () => {
          resizeObserver.disconnect();
          removeTouchPan();
          removePinchZoom();
          leafletMap.remove();
          leafletMapRef.current = null;
          markersRef.current.clear();
        };
      })
      .catch(() => setHasError(true));

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [places, onSelectPlace, shouldInitialize, text.attribution]);

  useEffect(() => {
    const leafletMap = leafletMapRef.current;
    const marker = markersRef.current.get(selectedId);
    if (!ready || !leafletMap || !marker) return;
    markSelectedMarker(markersRef.current, selectedId);
    leafletMap.panInside(marker.getLatLng(), { padding: PAN_INSIDE_PADDING });
  }, [ready, selectedId]);

  return (
    <div ref={viewportRef} className="absolute inset-0">
      <div ref={containerRef} className="public-map-canvas absolute inset-0" aria-label={label} />
      {ready ? (
        <div className="absolute top-3 right-3 z-10 flex flex-col divide-y divide-foreground border border-foreground bg-background sm:top-4 sm:right-4">
          <MapControlButton label={text.zoomIn} onClick={() => leafletMapRef.current?.zoomIn()}>
            <Plus aria-hidden="true" className="size-5" strokeWidth={2.25} />
          </MapControlButton>
          <MapControlButton label={text.zoomOut} onClick={() => leafletMapRef.current?.zoomOut()}>
            <Minus aria-hidden="true" className="size-5" strokeWidth={2.25} />
          </MapControlButton>
        </div>
      ) : null}
      {hasError ? (
        <p className="absolute inset-x-4 top-4 z-20 border border-accent bg-background px-3 py-2 text-center font-ui text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
          {text.unavailable}
        </p>
      ) : null}
    </div>
  );
}
