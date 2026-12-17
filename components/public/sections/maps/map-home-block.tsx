import { HomeFeatureBlock } from "@/components/public/sections/home-feature/home-feature-block";
import { MapPreviewPlate } from "@/components/public/sections/maps/map-preview-plate";
import { i18n } from "@/lib/i18n/public";

import type { MapHomeBlock as MapHomeBlockData } from "@/components/public/home/home-view-model";

export function MapHomeBlock({ block }: { block: MapHomeBlockData }) {
  const { map } = block;
  const text = i18n.public.maps;

  return (
    <HomeFeatureBlock
      titleId={`map-title-${block.id}`}
      variant={map.homeVariant}
      meta={[text.kicker, text.placesCount(map.itemsCount)]}
      title={map.title}
      titleStyled={map.titleStyled}
      lede={map.description}
      dataAttributes={{ "data-map-id": map.id }}
      link={{
        href: map.href,
        analytics: { contentType: "map", slug: map.slug, source: "issue_map", position: "map" },
      }}
      panel={{
        fit: "fill",
        content: <MapPreviewPlate preview={map.preview} />,
      }}
    />
  );
}
