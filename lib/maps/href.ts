export function getPublicMapHref(slug: string) {
  return `/mappe/${slug}`;
}

export function getPublicMapItemAnchorId(itemId: string) {
  return `luogo-${itemId}`;
}

export function getPublicMapItemIdFromHash(hash: string) {
  const anchor = hash.replace(/^#/, "");
  return anchor.startsWith("luogo-") ? anchor.slice("luogo-".length) : null;
}
