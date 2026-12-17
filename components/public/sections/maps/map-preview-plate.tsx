import { i18n } from "@/lib/i18n/public";

import type { PublicMapPreviewDto } from "@/lib/server/modules/maps/dto/public";

/* eslint-disable @next/next/no-img-element */

export function MapPreviewPlate({ preview }: { preview: PublicMapPreviewDto }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden bg-[#f2efe9]"
      style={{ containerType: "size" }}
    >
      <div className="absolute top-1/2 left-1/2 size-[max(100cqw,100cqh)] -translate-1/2">
        <div className="absolute inset-0 transition-transform duration-(--motion-slow) motion-safe:md:group-hover:scale-[1.03]">
          {preview.tiles.map((tile) => (
            <img
              key={tile.url}
              src={tile.url}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              className="absolute max-w-none select-none"
              style={{
                left: `${tile.left}%`,
                top: `${tile.top}%`,
                width: `${tile.width}%`,
                height: `${tile.height}%`,
              }}
            />
          ))}
          {preview.markers.map((marker, index) => (
            <span
              key={`${marker.left}-${marker.top}-${index}`}
              className="absolute size-3 -translate-1/2 rounded-full border-[1.5px] border-background bg-accent shadow-[0_1px_3px_rgba(0,0,0,0.35)]"
              style={{ left: `${marker.left}%`, top: `${marker.top}%` }}
            />
          ))}
        </div>
      </div>
      <span className="absolute right-0 bottom-0 bg-background/85 px-1.5 py-0.5 font-ui text-[10px] text-foreground">
        {i18n.public.maps.previewAttribution}
      </span>
    </div>
  );
}
