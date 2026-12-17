"use client";

import { ArrowDown, ArrowUp, ExternalLink, Plus, Save, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

import { CmsErrorState, CmsLoadingState } from "@/components/cms/common";
import {
  CmsActionButton,
  CmsCheckbox,
  CmsFormField,
  CmsPageHeader,
  CmsRichTextEditor,
  CmsSelect,
  CmsStyledTitleEditor,
  CmsTextInput,
  cmsToast,
  createStyledTitleValue,
  getStyledTitlePlainText,
  hasStyledTitleFormatting,
} from "@/components/cms/primitives";
import { CmsMapAddressSearch } from "@/features/cms/maps/components/map-address-search";
import { CmsMapWorkspaceCanvas } from "@/features/cms/maps/components/map-workspace-canvas";
import {
  useMapById,
  useMapItemsReorder,
  useMapUpdate,
  type MapDetail,
  type UpdateMapInput,
} from "@/features/cms/maps/hooks/use-map-crud";
import { cmsCrudRoutes } from "@/lib/cms/crud-routes";
import { invalidateAfterCmsMutation, mapTrpcErrorToCmsUiMessage } from "@/lib/cms/trpc";
import { i18n } from "@/lib/i18n";
import { getPublicMapHref } from "@/lib/maps/href";
import { updateMapInputSchema } from "@/lib/server/modules/maps/schema";
import { trpc } from "@/lib/trpc/react";
import { normalizeSlug } from "@/lib/validation/slug";

import type { MapHomeVariant } from "@/lib/server/modules/maps/schema";

const homeVariantOptions = [
  { value: "black", labelKey: "homeVariantBlack" },
  { value: "red", labelKey: "homeVariantRed" },
  { value: "default", labelKey: "homeVariantDefault" },
] as const;

type CmsMapWorkspaceScreenProps = {
  mapId: string;
  initialData?: MapDetail;
};

export function CmsMapWorkspaceScreen({ mapId, initialData }: CmsMapWorkspaceScreenProps) {
  const router = useRouter();
  const trpcUtils = trpc.useUtils();
  const text = i18n.cms;
  const mapText = text.forms.resources.maps;
  const mapQuery = useMapById(mapId, { initialData });
  const updateMutation = useMapUpdate();
  const reorderMutation = useMapItemsReorder();
  const map = mapQuery.data;
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const itemRowRefs = useRef(new Map<string, HTMLButtonElement>());
  const [titleStyled, setTitleStyled] = useState(() =>
    createStyledTitleValue(initialData?.title ?? "", initialData?.titleStyled),
  );
  const [descriptionRich, setDescriptionRich] = useState<unknown>(
    initialData?.descriptionRich ?? { type: "doc", content: [{ type: "paragraph" }] },
  );
  const [slug, setSlug] = useState(initialData?.slug ?? "");
  const [isActive, setIsActive] = useState(initialData?.isActive ?? true);
  const [homeVariant, setHomeVariant] = useState<MapHomeVariant>(
    initialData?.homeVariant ?? "black",
  );
  const [publishedAt, setPublishedAt] = useState<Date | null>(
    initialData?.publishedAt ? new Date(initialData.publishedAt) : null,
  );

  const selectItem = useCallback((itemId: string) => {
    setSelectedItemId(itemId);
    requestAnimationFrame(() => itemRowRefs.current.get(itemId)?.focus({ preventScroll: true }));
  }, []);

  if (mapQuery.isPending) return <CmsLoadingState />;
  if (mapQuery.isError || !map) {
    const mapped = mapTrpcErrorToCmsUiMessage(mapQuery.error);
    return <CmsErrorState title={mapped.title} description={mapped.description} />;
  }

  const saveMetadata = async () => {
    const data: UpdateMapInput = {
      title: getStyledTitlePlainText(titleStyled),
      slug: normalizeSlug(slug) || normalizeSlug(getStyledTitlePlainText(titleStyled)),
      titleStyled: hasStyledTitleFormatting(titleStyled) ? titleStyled : null,
      descriptionRich,
      homeVariant,
      isActive,
      publishedAt,
    };
    const validation = updateMapInputSchema.safeParse(data);
    if (!validation.success) {
      cmsToast.error(text.trpcErrors.badRequestDescription, text.trpcErrors.badRequestTitle);
      return;
    }

    try {
      const updated = await updateMutation.mutateAsync({ id: mapId, data: validation.data });
      setSlug(updated.slug);
      await invalidateAfterCmsMutation(trpcUtils, "maps.update", { id: mapId });
      cmsToast.success(mapText.updated);
    } catch (error) {
      const mapped = mapTrpcErrorToCmsUiMessage(error);
      cmsToast.error(mapped.description, mapped.title);
    }
  };

  const moveItem = async (index: number, direction: -1 | 1) => {
    const ids = map.items.map((item) => item.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    try {
      await reorderMutation.mutateAsync({ mapId, orderedItemIds: ids });
      await invalidateAfterCmsMutation(trpcUtils, "maps.reorderItems", { id: mapId });
    } catch (error) {
      const mapped = mapTrpcErrorToCmsUiMessage(error);
      cmsToast.error(mapped.description, mapped.title);
    }
  };
  const isPublic = map.isActive && Boolean(map.publishedAt) && map.items.length > 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <CmsPageHeader
        title={mapText.editTitle}
        actions={
          <div className="flex items-center gap-2">
            <CmsActionButton variant="outline" onClick={() => router.push("/cms/maps")}>
              <X aria-hidden />
              {text.common.cancel}
            </CmsActionButton>
            <CmsActionButton
              onClick={() => void saveMetadata()}
              isLoading={updateMutation.isPending}
            >
              <Save aria-hidden />
              {text.forms.save}
            </CmsActionButton>
          </div>
        }
      />

      <div className="cms-scroll min-h-0 flex-1 overflow-y-auto pb-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="min-w-0 space-y-5" aria-label={mapText.editTitle}>
            <CmsFormField label={text.forms.fields.title} htmlFor="map-workspace-title" required>
              <CmsStyledTitleEditor
                id="map-workspace-title"
                value={titleStyled}
                onChange={setTitleStyled}
                placeholder={text.forms.fields.title}
                accentLabel={mapText.titleStyledAccentAction}
                lineBreakLabel={mapText.titleStyledLineBreakAction}
                ariaLabel={mapText.titleStyledEditorAriaLabel}
              />
            </CmsFormField>

            <CmsFormField label={text.forms.fields.description} htmlFor="map-workspace-description">
              <CmsRichTextEditor
                value={descriptionRich}
                onChange={setDescriptionRich}
                ariaLabel={mapText.descriptionEditorAriaLabel}
              />
            </CmsFormField>

            <CmsMapAddressSearch
              onSelect={(coordinates) =>
                router.push(
                  `${cmsCrudRoutes.maps.items.create(mapId)}?latitude=${coordinates.latitude}&longitude=${coordinates.longitude}`,
                )
              }
            />
            <CmsMapWorkspaceCanvas
              items={map.items}
              selectedItemId={selectedItemId}
              onSelectItem={selectItem}
              onClearSelection={() => setSelectedItemId(null)}
              attribution={mapText.workspaceAttribution}
              unavailableText={mapText.workspaceMapUnavailable}
            />
          </section>

          <aside className="flex min-h-0 min-w-0 flex-col gap-6 lg:sticky lg:top-0 lg:self-start">
            <CmsFormField label={text.forms.fields.slug} htmlFor="map-slug" hint={mapText.slugHint}>
              <div className="flex items-center gap-2">
                <CmsTextInput
                  id="map-slug"
                  className="flex-1"
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                />
                <CmsActionButton
                  variant="outline"
                  size="xs"
                  onClick={() => setSlug(normalizeSlug(getStyledTitlePlainText(titleStyled)))}
                >
                  {text.forms.regenerateSlug}
                </CmsActionButton>
              </div>
            </CmsFormField>
            {isPublic ? (
              <Link
                href={getPublicMapHref(map.slug)}
                target="_blank"
                className="inline-flex items-center gap-2 font-ui text-[11px] font-bold uppercase tracking-[0.08em] underline underline-offset-2"
              >
                <ExternalLink className="size-3.5" aria-hidden />
                {mapText.viewPublic}
              </Link>
            ) : null}
            <section className="flex flex-wrap gap-x-6 gap-y-3">
              <CmsCheckbox label={mapText.activeLabel} checked={isActive} onChange={setIsActive} />
              <CmsCheckbox
                label={mapText.publishedLabel}
                checked={Boolean(publishedAt)}
                onChange={(checked) => setPublishedAt(checked ? new Date() : null)}
              />
            </section>
            <CmsFormField label={mapText.homeVariantLabel} htmlFor="map-home-variant">
              <CmsSelect
                value={homeVariant}
                options={homeVariantOptions.map((option) => ({
                  value: option.value,
                  label: mapText[option.labelKey],
                }))}
                onValueChange={(nextVariant) => setHomeVariant(nextVariant as MapHomeVariant)}
              />
            </CmsFormField>
            <section className="flex min-h-0 min-w-0 flex-col rounded-[6px] border border-foreground bg-card p-4 lg:max-h-[clamp(480px,68dvh,760px)]">
              <section
                className="flex min-h-0 flex-1 flex-col space-y-3"
                aria-label={mapText.itemsSection}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="font-ui text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                    {mapText.itemsSection}
                  </div>
                  <CmsActionButton
                    variant="outline"
                    size="xs"
                    onClick={() => router.push(cmsCrudRoutes.maps.items.create(mapId))}
                  >
                    <Plus aria-hidden />
                    {mapText.newItem}
                  </CmsActionButton>
                </div>
                {map.items.length === 0 ? (
                  <p className="rounded-[6px] border border-dashed border-border px-3 py-4 font-ui text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    {mapText.itemsEmpty}
                  </p>
                ) : (
                  <div className="cms-scroll min-h-0 space-y-2 overflow-y-auto pr-1">
                    {map.items.map((item, index) => {
                      const selected = item.id === selectedItemId;
                      return (
                        <div
                          key={item.id}
                          className={`rounded-[6px] border p-3 ${selected ? "border-accent bg-accent/10" : "border-border bg-card"}`}
                        >
                          <button
                            ref={(element) => {
                              if (element) itemRowRefs.current.set(item.id, element);
                              else itemRowRefs.current.delete(item.id);
                            }}
                            type="button"
                            className="w-full text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                            onClick={() => selectItem(item.id)}
                            aria-pressed={selected}
                          >
                            <span className="block font-editorial text-[16px] leading-[1.2] text-foreground">
                              {item.title}
                            </span>
                            <span className="mt-1 block font-ui text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                              {mapText.itemOrder(item.sortOrder + 1)}
                            </span>
                          </button>
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <Link
                              href={cmsCrudRoutes.maps.items.edit(mapId, item.id)}
                              className="inline-flex font-ui text-[10px] font-bold uppercase tracking-[0.08em] text-accent underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                            >
                              {text.quickActions.edit}
                            </Link>
                            <div className="flex gap-1">
                              <CmsActionButton
                                variant="outline"
                                size="xs"
                                aria-label={mapText.moveItemUp(item.title)}
                                disabled={index === 0 || reorderMutation.isPending}
                                onClick={() => void moveItem(index, -1)}
                              >
                                <ArrowUp aria-hidden />
                              </CmsActionButton>
                              <CmsActionButton
                                variant="outline"
                                size="xs"
                                aria-label={mapText.moveItemDown(item.title)}
                                disabled={
                                  index === map.items.length - 1 || reorderMutation.isPending
                                }
                                onClick={() => void moveItem(index, 1)}
                              >
                                <ArrowDown aria-hidden />
                              </CmsActionButton>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
