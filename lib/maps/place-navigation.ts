export function getAdjacentPlaceId(ids: readonly string[], currentId: string, step: 1 | -1) {
  if (ids.length === 0) return null;
  const currentIndex = Math.max(0, ids.indexOf(currentId));
  return ids[(currentIndex + step + ids.length) % ids.length] ?? null;
}

export function formatPlaceNumber(position: number, total: number) {
  return String(position).padStart(Math.max(2, String(total).length), "0");
}

function normalizeSearchText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function filterPlacesByTitle<T extends { title: string }>(
  places: readonly T[],
  query: string,
) {
  const needle = normalizeSearchText(query);
  if (!needle) return [...places];
  return places.filter((place) => normalizeSearchText(place.title).includes(needle));
}
