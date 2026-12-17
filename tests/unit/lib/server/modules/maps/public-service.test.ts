import { beforeEach, describe, expect, it, vi } from "vitest";

const publicMapsRepositoryMock = vi.hoisted(() => ({
  getTeasersByIds: vi.fn(),
  getBySlug: vi.fn(),
  listPublished: vi.fn(),
}));

vi.mock("@/lib/server/modules/maps/repository/public", () => ({
  publicMapsRepository: publicMapsRepositoryMock,
}));

import { publicMapsService } from "@/lib/server/modules/maps/service/public";

const mapId = "00000000-0000-4000-8000-000000000001";
const itemId = "00000000-0000-4000-8000-000000000002";
const now = new Date("2026-12-18T09:00:00.000Z");
const paragraph = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

describe("publicMapsService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("builds teasers with the page link, a plain description and a static preview", async () => {
    publicMapsRepositoryMock.getTeasersByIds.mockResolvedValue([
      {
        id: mapId,
        slug: "spazi-sociali",
        title: "Spazi sociali",
        titleStyled: null,
        descriptionRich: paragraph("Dove ci si incontra."),
        homeVariant: "red",
        items: Array.from({ length: 8 }, (_, index) => ({
          latitude: { toString: () => String(44.64 + index * 0.002) },
          longitude: { toString: () => String(10.92 + index * 0.002) },
        })),
      },
    ]);

    const [teaser] = await publicMapsService.getTeasersByIds([mapId], now);

    expect(publicMapsRepositoryMock.getTeasersByIds).toHaveBeenCalledWith([mapId], now);
    expect(teaser).toMatchObject({
      href: "/mappe/spazi-sociali",
      description: "Dove ci si incontra.",
      itemsCount: 8,
      homeVariant: "red",
    });
    expect(teaser?.preview.markers).toHaveLength(8);
    expect(teaser?.preview.tiles.length).toBeGreaterThan(0);
    for (const marker of teaser?.preview.markers ?? []) {
      expect(marker.left).toBeGreaterThan(0);
      expect(marker.left).toBeLessThan(100);
      expect(marker.top).toBeGreaterThan(0);
      expect(marker.top).toBeLessThan(100);
    }
  });

  it("returns the full map with string coordinates for its page", async () => {
    publicMapsRepositoryMock.getBySlug.mockResolvedValue({
      id: mapId,
      slug: "spazi-sociali",
      title: "Spazi sociali",
      titleStyled: null,
      descriptionRich: null,
      homeVariant: "black",
      publishedAt: new Date("2026-12-01T10:00:00.000Z"),
      updatedAt: new Date("2026-12-10T10:00:00.000Z"),
      items: [
        {
          id: itemId,
          title: "Polisportiva",
          descriptionRich: null,
          latitude: { toString: () => "44.657800" },
          longitude: { toString: () => "10.900600" },
          sortOrder: 0,
        },
      ],
    });

    const map = await publicMapsService.getBySlug("spazi-sociali", now);

    expect(publicMapsRepositoryMock.getBySlug).toHaveBeenCalledWith("spazi-sociali", now);
    expect(map).toMatchObject({
      href: "/mappe/spazi-sociali",
      publishedAt: "2026-12-01T10:00:00.000Z",
      items: [{ id: itemId, latitude: "44.657800", longitude: "10.900600" }],
    });
  });

  it("returns null when the map is not published", async () => {
    publicMapsRepositoryMock.getBySlug.mockResolvedValue(null);

    await expect(publicMapsService.getBySlug("bozza", now)).resolves.toBeNull();
  });
});
