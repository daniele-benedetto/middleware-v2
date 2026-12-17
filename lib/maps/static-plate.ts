export type StaticMapCoordinate = { latitude: number; longitude: number };

export type StaticMapTile = {
  url: string;
  left: number;
  top: number;
  width: number;
  height: number;
};

export type StaticMapMarker = { label: string; left: number; top: number };

export type StaticMapPlate = {
  zoom: number;
  tiles: StaticMapTile[];
  markers: StaticMapMarker[];
};

export type StaticMapPlateOptions = {
  width: number;
  height: number;
  safeWidth: number;
  safeHeight: number;
  tileSize: number;
  minZoom: number;
  maxZoom: number;
};

const TILE_SIZE_PX = 256;
const TILE_SUBDOMAINS = ["a", "b", "c"];
const MODENA_CENTER: StaticMapCoordinate = { latitude: 44.6458885, longitude: 10.9255707 };
const EMPTY_MAP_ZOOM = 13;

function projectToWorldPixels({ latitude, longitude }: StaticMapCoordinate, zoom: number) {
  const scale = TILE_SIZE_PX * 2 ** zoom;
  const sinLatitude = Math.sin((latitude * Math.PI) / 180);

  return {
    x: ((longitude + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sinLatitude) / (1 - sinLatitude)) / (4 * Math.PI)) * scale,
  };
}

function toPixels(length: number, options: StaticMapPlateOptions) {
  return (length / options.tileSize) * TILE_SIZE_PX;
}

function fitsSafeArea(points: StaticMapCoordinate[], zoom: number, options: StaticMapPlateOptions) {
  const projected = points.map((point) => projectToWorldPixels(point, zoom));
  const xs = projected.map((point) => point.x);
  const ys = projected.map((point) => point.y);

  return (
    Math.max(...xs) - Math.min(...xs) <= toPixels(options.safeWidth, options) &&
    Math.max(...ys) - Math.min(...ys) <= toPixels(options.safeHeight, options)
  );
}

function resolveZoom(points: StaticMapCoordinate[], options: StaticMapPlateOptions) {
  if (points.length === 0) return EMPTY_MAP_ZOOM;

  for (let zoom = options.maxZoom; zoom > options.minZoom; zoom -= 1) {
    if (fitsSafeArea(points, zoom, options)) return zoom;
  }

  return options.minZoom;
}

function resolveCenter(points: StaticMapCoordinate[], zoom: number) {
  if (points.length === 0) return projectToWorldPixels(MODENA_CENTER, zoom);

  const projected = points.map((point) => projectToWorldPixels(point, zoom));
  const xs = projected.map((point) => point.x);
  const ys = projected.map((point) => point.y);

  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

function tileUrl(zoom: number, x: number, y: number) {
  const subdomain = TILE_SUBDOMAINS[(x + y) % TILE_SUBDOMAINS.length];
  return `https://${subdomain}.tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
}

function toPercent(value: number, total: number) {
  return Math.round((value / total) * 100_000) / 1000;
}

export function buildStaticMapPlate(
  points: StaticMapCoordinate[],
  options: StaticMapPlateOptions,
): StaticMapPlate {
  const zoom = resolveZoom(points, options);
  const center = resolveCenter(points, zoom);
  const width = toPixels(options.width, options);
  const height = toPixels(options.height, options);
  const originX = center.x - width / 2;
  const originY = center.y - height / 2;
  const tiles: StaticMapTile[] = [];

  for (let y = Math.floor(originY / TILE_SIZE_PX); y * TILE_SIZE_PX < originY + height; y += 1) {
    for (let x = Math.floor(originX / TILE_SIZE_PX); x * TILE_SIZE_PX < originX + width; x += 1) {
      tiles.push({
        url: tileUrl(zoom, x, y),
        left: toPercent(x * TILE_SIZE_PX - originX, width),
        top: toPercent(y * TILE_SIZE_PX - originY, height),
        width: toPercent(TILE_SIZE_PX, width),
        height: toPercent(TILE_SIZE_PX, height),
      });
    }
  }

  return {
    zoom,
    tiles,
    markers: points.map((point, index) => {
      const projected = projectToWorldPixels(point, zoom);
      return {
        label: String(index + 1).padStart(2, "0"),
        left: toPercent(projected.x - originX, width),
        top: toPercent(projected.y - originY, height),
      };
    }),
  };
}
