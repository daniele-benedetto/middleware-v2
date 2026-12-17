import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PublicMapPage } from "@/components/public/pages/public-map-page";
import { PublicPageFallback } from "@/components/public/public-page-fallback";
import { i18n } from "@/lib/i18n";
import { getPublicMapHref } from "@/lib/maps/href";
import { getPublicMapPageData } from "@/lib/public/server/map-page";
import { extractPlainText } from "@/lib/rich-text/plain-text";
import { buildPageMetadata } from "@/lib/seo";

import type { Metadata } from "next";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const map = await getPublicMapPageData(slug);
  return map
    ? buildPageMetadata({
        title: map.title,
        description: extractPlainText(map.descriptionRich) ?? undefined,
        path: getPublicMapHref(slug),
      })
    : buildPageMetadata({
        title: i18n.public.metadata.mapNotFound,
        path: getPublicMapHref(slug),
        index: false,
      });
}

async function Content({ params }: Props) {
  const map = await getPublicMapPageData((await params).slug);
  if (!map) notFound();
  return <PublicMapPage map={map} />;
}

export default function PublicMapRoute({ params }: Props) {
  return (
    <Suspense fallback={<PublicPageFallback />}>
      <Content params={params} />
    </Suspense>
  );
}
