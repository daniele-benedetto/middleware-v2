# Architecture Overview

This document is the short, current overview of how `middleware-v2` is wired.

Use it as the entrypoint before diving into `docs/cms-ui.md` (UI) or `docs/production-ops.md` (operations).

## System Snapshot

- Single-package Next.js 16 app with App Router.
- React 19, RSC-first CMS, Tailwind v4.
- tRPC-only API surface at `app/api/trpc/[trpc]/route.ts`.
- Prisma + Postgres for application data.
- Better Auth for session management.
- S3-compatible private object storage for CMS media upload and controlled public proxying.
- Redis-backed rate limiting is mandatory in production.

## Where Things Live

- `app/(cms)/cms/*`: CMS routes, layouts, and thin server entrypoints.
- `app/(auth)/cms/login/*`: login route.
- `features/cms/*`: domain screens, hooks, and feature-scoped components.
- `components/cms/*`: shared CMS primitives, layout parts, and common UI states.
- `components/public/primitives/*`: public visual atoms and class helpers, with no data fetching.
- `components/public/compounds/*`: small public UI assemblies composed from primitives.
- `components/public/sections/*`: route-agnostic public page sections such as the issue dossier.
- `components/public/pages/*`: public page-level compositions used by App Router entrypoints.
- `lib/cms/*`: frontend shared auth, query, invalidation, and error-mapping helpers.
- `lib/public/server/*`: public data loaders for App Router rendering.
- `lib/public/types/*`: type-only public DTO aliases shared by loaders and components.
- `lib/server/trpc/*`: transport, context, procedure builders, middleware, and routers.
- `lib/server/modules/<resource>/*`: per-domain `schema`, `dto`, `policy`, `repository`, `service`.
- `prisma/schema.prisma`: data model.
- `lib/prisma.ts`: Prisma client singleton.

## Request Flow

```text
CMS page/request
  -> App Router route or layout
  -> auth gate / param parsing / prefetch
  -> feature screen
  -> tRPC client call
  -> /api/trpc
  -> tRPC context + middleware
  -> router
  -> service
  -> repository
  -> Prisma
  -> Postgres
```

## CMS Route Model

- CMS pages live under `app/(cms)/cms`.
- `app/(cms)/cms/layout.tsx` protects the CMS shell server-side through `requireCmsSession("/cms")`.
- Route files are intentionally thin and delegate UI composition to `features/cms/<resource>/screens/*`.
- Route params are validated at the boundary before page logic continues.
- RSC is the default; client components are used only where interaction is required.

## tRPC Backend Model

- `app/api/trpc/[trpc]/route.ts` is the single API transport.
- `createTrpcContext()` attaches the raw `Request` plus the resolved auth session.
- Base procedures in `lib/server/trpc/procedures.ts` layer auth and rate-limit behavior.
- Resource routers orchestrate only: input parsing, policy checks, service calls, and output validation.
- Services enforce domain rules and cross-entity invariants.
- Repositories own database access, Prisma `select`s, and transactions.
- DTOs are validated again on the way out before data reaches the client.

## Data Fetching And Cache

- CMS list first paint is prefetched server-side through the direct tRPC caller in `lib/cms/trpc/server-prefetch.ts`.
- Shared React Query defaults live in `lib/cms/trpc/query-policy.ts` and are applied by `lib/trpc/provider.tsx`.
- List hooks keep previous data visible during filter, sort, and pagination changes.
- Post-mutation cache invalidation is centralized in `lib/cms/trpc/invalidation.ts`.
- The public home uses `lib/public/server/home.ts` as its single data loader for page rendering and metadata.
- Public read loaders in `lib/public/server/*` are cached with `"use cache"` + `cacheLife("hours")` + a per-resource `cacheTag` (home, issue, issues archive, article, articles archive, course, static page, navigation, questionnaire, questionnaire report, map page, listen pages, sitemap). Keep `"use cache"` on deterministic async loaders with serializable arguments and return values, never at layout/route file level. Validate cache changes with the VPS Docker build, not only local `pnpm build`: DB-backed cache scopes that do not settle during prerender fail with `USE_CACHE_TIMEOUT`.
- `getLegalConsentVersion` is request-scoped (`React.cache`), not `"use cache"`.
- Public layout slots such as navigation, consent, and analytics are wrapped in `<Suspense>`.
- CMS mutation flows invalidate the affected public cache tags through `lib/public/server/revalidation.ts`.
- The public home loader calls the public issue service directly, not the request-bound tRPC caller, so it is safe to reuse across requests.
- The public home loader uses `publicIssuesService.listPublishedItems()` for archive cards, avoiding the `countPublished()` query used by paginated API responses.
- Public issue pages use `lib/public/server/issue-page.ts`.
- Public static CMS pages use `lib/public/server/page.ts`; only slugs listed in `PUBLIC_STATIC_PAGE_SLUGS` are routed publicly at top level.
- The flat article archive uses `lib/public/server/articles-archive.ts` (`PUBLIC_ARTICLES_ARCHIVE_CACHE_TAG`, `public-articles-archive`), consumed by both `/articoli` and `/feed.xml`.
- Sitemap data access lives in `lib/public/server/sitemap.ts` (`PUBLIC_SITEMAP_CACHE_TAG`, `public-sitemap`); `app/sitemap.ts` only maps entries to URLs and calls `connection()` so the sitemap is never frozen at build time.
- `/sitemap.xml` and `/feed.xml` are dynamic (`ƒ`) routes on top of cached loaders; `/feed.xml` also sets HTTP `s-maxage`.
- Missing public content returns a real `404`: public pages stream behind `app/(public)/loading.tsx`, so a `notFound()` in the page would ship as `200` + `noindex` (soft 404). `proxy.ts` resolves the pathname with `lib/public/routes/public-content-route.ts` and checks existence with `lib/public/server/content-availability.ts` (id-only queries with the same visibility rules as the page loaders) before rendering; missing content is rewritten to `app/(public)/non-trovato`, which calls `notFound()` during prerender and is therefore served as a real `404` with the public layout (a `status` on `NextResponse.next()` is not enough: production serves the PPR shell with `200`). Only GET/HEAD document requests are checked (RSC/prefetch requests and server actions pass through) and any lookup error fails open. A new top-level static route must be added to `RESERVED_TOP_LEVEL_SEGMENTS`; a unit test enforces it.
- SEO metadata builders live in `lib/seo/metadata.ts`: descriptions go through `toMetaDescription` (160 chars, word boundary) while pages keep the full text; the homepage uses a stable brand title (`buildHomeMetadata`) instead of the current issue title; listen pages are `noindex, follow` and self-canonical. `twitter:creator` and `Organization.sameAs` come from the optional `NEXT_PUBLIC_TWITTER_HANDLE` and `NEXT_PUBLIC_SOCIAL_PROFILES` build-time variables.
- Route segment config exports such as `runtime`, `dynamic`, `revalidate`, `fetchCache`, and `dynamicParams` must not be added while `cacheComponents: true` is enabled.
- Public loaders must not call `getTrpcCaller()` because it depends on request headers and makes otherwise static pages request-bound.
- Public loaders must not read `cookies()`, `headers()`, `searchParams`, sessions, or mutable request state inside `"use cache"` scopes. Read runtime values outside cache scopes and pass plain serializable values into cached functions only when needed.
- Avoid shared Maps or closures containing unresolved runtime Promises inside cached functions; Next.js 16 documents this as a cause of `USE_CACHE_TIMEOUT` during prerender.
- Article `contentPreview` is derived and capped server-side before serialization; fully removing `contentRich` from home queries requires persisted derived fields such as `readingTimeMinutes` and `contentPreview`.
- The public home cache tag is `PUBLIC_HOME_CACHE_TAG` (`public-home`); use `revalidateTag(PUBLIC_HOME_CACHE_TAG, { expire: 0 })` when CMS publish flows need immediate public refresh.
- The public issue cache tag is `PUBLIC_ISSUE_PAGE_CACHE_TAG` (`public-issue`); use `revalidateTag(PUBLIC_ISSUE_PAGE_CACHE_TAG, { expire: 0 })` when published issue pages need immediate refresh.
- The public static page cache tag is `PUBLIC_PAGE_CACHE_TAG` (`public-page`); use it when CMS page publishing needs immediate refresh.

## Public Frontend Composition

- App Router files under `app/(public)/*` stay thin: load data, build metadata, handle `notFound()`, and render a page component.
- Page-level public compositions live in `components/public/pages/*`; reuse them when two routes share the same layout, as `/` and `/uscite/[slug]` do with `PublicHomePage`.
- CMS-authored public page bodies render TipTap JSON server-side through `components/public/rich-text/*`; do not ship the CMS editor to public routes.
- Sections live in `components/public/sections/*` when they represent a route-agnostic content band or editorial block.
- Compounds live in `components/public/compounds/*` when a small assembly is reusable across sections but is not a full section by itself.
- Primitives live in `components/public/primitives/*` when they are visual atoms, typography helpers, or token-backed classes with no route or data knowledge.
- Shared public view-model helpers can live beside the section/page that owns the shape. Keep them deterministic and data-only.
- Public components should receive already-shaped props and should not import server loaders.
- Prefer CSS and small vanilla client components for baseline interaction. Add GSAP only for a concrete editorial motion requirement that cannot be served well by CSS.

## Public Analytics Model

- Analytics target: free, GDPR-friendly, editorial statistics only.
- Preferred implementation: self-hosted Umami, cookieless, served from a first-party subdomain such as `stats.middleware.media`.
- Analytics must run only on public routes; CMS routes, tRPC calls, auth routes, and media management screens must not be tracked.
- Do not send user IDs, emails, session IDs, CMS roles, raw IPs, article author/editor identities as visitor identifiers, or any other custom personal data to analytics events.
- Allowed measurements are aggregate pageviews, referrers, UTM campaigns, device/browser class, country-level geography when provided by Umami, and explicit editorial events such as newsletter CTA clicks, outbound link clicks, media-download clicks, and issue/article engagement events.
- Event names must be stable, generic, and non-identifying, for example `newsletter_click`, `outbound_link_click`, `article_audio_play`, `issue_archive_open`.
- Event data must stay generic and non-identifying. Allowed examples include `content_type`, `slug`, `issue_slug`, `course_slug`, and `position`; do not include raw text entered by users, emails, user IDs, session IDs, IPs, or CMS roles.
- Current public event taxonomy:
  - `audio_cta_click`: explicit click from article/lesson page to listen page.
  - `article_audio_play`: first real play in the listen player for article or lesson audio.
  - `audio_progress`: coarse listen milestones only (`25`, `50`, `75`), never continuous time updates.
  - `audio_complete`: audio completion.
  - `audio_bookmark_add`: user adds a local audio bookmark; bookmark text is not sent.
  - `content_card_click`: click on major editorial cards where source/position context is useful beyond the destination pageview.
  - `issue_archive_open` and `course_archive_open`: explicit archive CTA clicks.
  - `menu_open` and `menu_navigate`: fullscreen menu interaction.
  - `outbound_link_click`: external link clicks from rich text, footer, or menu; record hostname only, not full URL.
- Keep analytics script loading client-side and isolated from public server loaders so Cache Components data paths remain request-safe.
- The tracker should respect browser Do Not Track, exclude URL hashes by default, and use a production domain allowlist when configured.
- Umami Performance/Core Web Vitals may be enabled with `NEXT_PUBLIC_UMAMI_PERFORMANCE=true` only when the deployed Umami version supports `data-performance` (`v3.1.0` or newer).
- The public search's popular-article suggestions are an application-owned,
  time-bounded cache of Umami pageview reports. A daily one-shot job reads Umami's
  HTTPS API and writes `ArticlePopularity` records; application code never reads or
  migrates the separate Umami database. Suggestions fall back to the latest public
  articles when the cache is missing or older than 48 hours.
- Public search reads the `global_search_documents` projection (Postgres full-text, `italian`). Every query word is matched as a prefix. The projection is rebuilt when the source fingerprint changes, checked at most every 15 seconds per process and serialized across processes with an advisory lock; bump `PROJECTION_VERSION` in the search repository whenever projected fields change. Search results and suggestions share one shape and look identical: type, optional `context` (issue number for articles, "open" for live questionnaires, course title for lessons, lesson count for courses), title and the first 40 words of the body.
- Default legal stance: cookieless aggregate analytics use a mandatory informational banner in `acknowledge` mode (`Ho capito`). If legal review requires opt-in, switch `NEXT_PUBLIC_PRIVACY_BANNER_MODE` to `consent` and load analytics only after `mw_cookie_consent` is accepted.
- Initial analytics retention target: 13 months for annual editorial comparison and seasonality checks.
- The analytics database is operational telemetry, not editorial source data. Keep it separate from the application database and exclude it from Prisma application migrations.

Minimal route pattern for a new public page:

```tsx
import { SomePublicPage } from "@/components/public/pages";
import { getSomePublicData } from "@/lib/public/server/some-page";

export async function generateMetadata() {
  const data = await getSomePublicData();
  return buildPageMetadata({ title: data.title, path: "/some-page" });
}

export default async function Page() {
  const data = await getSomePublicData();
  return <SomePublicPage data={data} />;
}
```

Minimal cached public loader pattern:

```ts
import "server-only";

import { cacheLife, cacheTag } from "next/cache";

export const PUBLIC_SOME_CACHE_TAG = "public-some";

export async function getSomePublicData(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(PUBLIC_SOME_CACHE_TAG);

  return publicSomeService.getBySlug(slug);
}
```

Before using this pattern for DB-backed production loaders, validate it through `scripts/production-deploy-manual.sh --dry-run --allow-dirty --skip-local-checks` and a real Docker build path, because local `pnpm build` can pass while the VPS Docker build still reports `USE_CACHE_TIMEOUT`.

Minimal section pattern:

```tsx
import { publicTypography } from "@/components/public/primitives";

type EditorialSectionProps = {
  title: string;
  description?: string;
};

export function EditorialSection({ title, description }: EditorialSectionProps) {
  return (
    <section>
      <h2 className={publicTypography.sectionTitle}>{title}</h2>
      {description ? <p className={publicTypography.body}>{description}</p> : null}
    </section>
  );
}
```

## Auth And Roles

- Better Auth is the source of truth for sessions.
- Public email/password signup is disabled. Users are created only through the
  ADMIN-restricted user-management flow; email/password login remains enabled.
- `lib/server/auth/session.ts` resolves the request session once at the backend boundary.
- `lib/cms/auth.ts` wraps CMS session access with `react.cache` for request-local reuse in server components.
- Authorization is defense-in-depth:
  - CMS route/layout gating for protected pages.
  - tRPC middleware + module policy for API access.
  - Media upload/blob routes also verify session and role before touching Blob storage.

Current role matrix:

- `users.*`, `auditLogs.*`: `ADMIN`
- `questionnaires.*`: `ADMIN`, `EDITOR`; responses, in-progress drafts, CSV exports and results: `ADMIN`
- `questionnaireReports.*`: `ADMIN`, `EDITOR` (figure previews expose percentages only, never counts)
- `issues.*`, `articles.*`, `categories.*`, `authors.*`, `courses.*`, `lessons.*`, `maps.*`, `pages.*`, `navigation.*`, `media.*`: `ADMIN`, `EDITOR`

## Media Flow

Upload flow:

1. The client calls `POST /api/cms/media/upload`.
2. The route applies Redis-backed rate limiting and requires an exact same-origin
   request before reading the authenticated session.
3. The route checks role, file name/path, size, extension, declared MIME type and
   binary signature before accepting the upload.
4. The app uploads the file server-side to private S3-compatible object storage.

Read/download flow:

1. CMS UI resolves preview/download URLs through `/api/cms/media/blob?pathname=...`.
2. `app/api/cms/media/blob/route.ts` checks session and role before reading any blob.
3. The route fetches the private object and streams it back with `cache-control: private, no-store, max-age=0`.

Public media reads use Redis-backed public-read limits and require an exact
canonical pathname reference in a published article, lesson, or page. Substring
matches must never authorize a private object.

Editorial image semantics:

- Blob stores the media asset; it is not the source of public accessibility text.
- Article image alt text is stored on `Article.imageAlt` because the same asset can have different editorial meaning in different contexts.
- Public renderers MUST resolve article image alt through `editorialImageAlt(article.imageAlt)` (`lib/public/format/image.ts`), the single point that encodes the policy. **Declared policy (A11Y-6):** an editorial image without `imageAlt` is intentionally decorative → `alt=""`; the meaning is already carried by the adjacent heading. This is a deliberate choice, not a missing description.
- SEO metadata and structured data may reuse `imageAlt` when an article image is selected.

## Runtime Invariants

- Single environment for now: one production deployment and one production database, no staging split assumed.
- tRPC is the only application API surface.
- Redis-backed rate limiting is required in production.
- If Redis is missing or unavailable in production, rate-limited CMS writes fail closed.
- CMS media uploads and public media reads are included in the production
  fail-closed rate-limit surface.
- Local development and tests may fall back to in-memory rate-limit counters.
- Resource deletion is hard delete.
- `Article.slug` is globally unique and normalized before persistence to support canonical `/articoli/:slug` URLs.
- `publishedAt` must only be set when an article status is `PUBLISHED`.
- `contentRich` and `audioChunks` should remain backward-compatible versioned payloads.

## Issue Home Regia

- Public home composition is issue-centric. `Issue.homeBlocks` is the editorial source of truth for the current issue home layout.
- Articles remain content entities with category, author, media, and publication metadata. They do not own home placement state.
- `Issue.homeVariant` stores the visual variant for the issue across dossier blocks and issue archive cards (`black`, `red`, or `default`).
- `Issue.homeBlocks` is a validated JSON array. Narrative blocks store article assignment and featured placement; resource blocks store their referenced resource ID; visual variant state belongs to the issue, not to individual blocks.
- Blocks use only manually assigned articles. Empty blocks are allowed in CMS state and are skipped by the public renderer.
- Supported block types are `opening`, `body`, `rupture`, `closing`, `course`, `map`, `questionnaireInvite`, `questionnaireReport`, and `preview`.
- `map` is a teaser of a published map (title, plain description, place count, up to six place names) that links to its page `/mappe/:slug`. It renders nothing while the map is inactive, unpublished, scheduled for a future `publishedAt` or empty.
- `questionnaireReport` links the published analysis article of a closed questionnaire (title, lede, up to three key figures, reading time). It renders nothing until the report is published. The retired `questionnaireAnalysis` type is dropped when home blocks are parsed, so stored issues that still contain it keep loading and lose it on the next save.
- `body` blocks can set `featuredPlacement` to `left` or `right`; `right` also makes the featured article last in that block's numbering order.
- One article can be assigned to one home block only. The server schema rejects duplicate article assignments across blocks.
- `opening`, `rupture`, and `closing` are single-article blocks.
- `opening` and `rupture` cannot include block title or description. Their article is the editorial payload.
- `closing` can include title and description while still allowing only one article.
- A `preview` block selects another issue through `previewIssueId`. The target issue may be unpublished, but the rendered article must be published. The resolver uses its `opening` article first, then the first published article assigned by its home regia. Preview articles are public independently of their parent issue, while unpublished issues remain unavailable as dossiers.
- The public renderer resolves blocks from `Issue.homeBlocks`. If no valid blocks exist, it renders the issue's unpaginated articles.
- Shared helper rules for editing and layout generation live in `lib/issues/home-block-rules.ts`. Server validation remains in `lib/server/modules/issues/schema/index.ts`; keep both aligned when block rules change.

## Questionnaire Conditional Logic

- A questionnaire is a versioned JSON `definition` (steps → fields) stored on `Questionnaire`; every response keeps the `definitionSnapshot` it was answered with. The structure is locked after the first response; only `publicResults` and `resultsOrder` stay editable (`schema/structure.ts` defines what counts as structure).
- All conditional behaviour is one rule shape, defined and evaluated in `lib/server/modules/questionnaires/schema/logic.ts` (pure, shared by server validation, the public fill-in flow and the CMS editor). `schema/definition.ts` re-exports it.
- A rule is a single condition (`{ fieldId, operator, value? }`, the original shape, still valid) or a group `{ match: "all" | "any", conditions }` (E / O, no nesting).
- Where a rule can live: `field.visibleWhen` (show), `field.requiredWhen` (mandatory on top of `required`), `option.visibleWhen` (offer a choice option), `step.visibleWhen` (show the whole step), `step.endWhen` (skip every later step and go to the review).
- A rule only references fields that come before it (`step.endWhen` also sees its own step), so cycles are impossible. Every answerable field type can control a rule; operators depend on the type (comparisons and ranges on numbers and dates, sets and selection counts on choices, the synthetic "Altro" option, presence on anything).
- When the optional copy `earlyEndMessage` is set, a step that satisfies `endWhen` closes on that message (with `earlyEndTitle`) instead of review and submission: nothing is submitted, the draft in progress stays.
- `definition.alternateWording` (`{ when?, texts }`) rewords titles, questions, descriptions and answer labels, keyed by step / field / option / alternative / grid item id, for whoever satisfies `when`. Only the public form and its review use it: ids, answers, results, CSV and CMS keep the normal texts, so data stay aggregated. It is part of the locked structure.
- `greaterThanField` compares two numeric answers: `value` is the id of another earlier numeric field. It holds only when both are visible and answered with a number.
- Invariants: a condition is never satisfied while its controlling field is hidden; while it is unanswered only `notAnswered` holds. A choice left without options to pick is hidden. Scale conditions and scale answers must be values the scale offers.
- `resolveQuestionnaireLogic(definition, answers)` is the single evaluator: visible fields, currently mandatory fields, hidden options, early end. `createQuestionnaireAnswersSchema` validates submissions with it and stores only answers of visible fields.
- Results: conditional fields carry an `audience` (shown to N of M, with the label-resolved rules) in the CMS summary only, never in the public analysis; the CSV marks cells of fields that were not shown; the CMS summary can be filtered with a rule over any field (`questionnaires.getSummary({ filter })`).
- `grid` fields (rows × columns, one column per row) store `{ rowId: columnId }`; a required grid needs every row. As a rule source a grid only supports `answered` / `notAnswered`. Row ids are unique across all field ids, so results treat each row as a virtual `singleChoice` field (`schema/grid.ts`): the CMS summary, the public analysis and the CSV show one entry per row, in column order.
- The public analysis DTO keeps the flat `fields` list and adds `sections` (one per step with public results: step id, title, description, ordered `fieldIds`, grid rows included); the home block navigates by section and stacks each question with its result, suppressed fields included.
- A `multipleChoice` option can be `exclusive`: selecting it clears the other options (and Altro) in the UI, and the answer schema rejects any combination that includes it.
- `integer` / `decimal` fields can declare `alternatives` (non-numeric answers such as "Non lo so"). The answer is either a number or an alternative id; `0` stays a valid number. Alternatives count as `answered` but never satisfy numeric conditions, are excluded from numeric statistics and are reported as a separate distribution in the analysis, CSV, review and CMS.
- New operators or rule locations must stay additive: stored definitions and cached public payloads are parsed with the current schema.

## Questionnaire Reports (Analysis Articles)

- `Map` has a globally unique `slug` (`maps_slug_key`) for its public page `/mappe/:slug` (`lib/maps/href.ts`; each place is deep-linkable as `#luogo-<itemId>`). The hero follows the article pattern (title scale, description as inline lede, meta rail). Below it, on desktop, a 50/50 split fills the viewport under the sticky chrome: the selected place's card (scrolling on its own) and the Leaflet map. One place is always selected (the first, or the one in the hash, which also scrolls the split into view); the index with search replaces the card on demand. On mobile the map sticks under the header, the card flows below and the place toolbar sticks to the bottom. Place cards are server-rendered (all of them, only the selected one visible) and the client explorer toggles them. The CMS derives it from the title and suffixes `-2`, `-3`… on collision; an explicit duplicate slug is a 409. A map is public when it is active, has a `publishedAt` not in the future and at least one item. The page loader is `lib/public/server/map-page.ts` (`public-map` tag); map writes also expire home, issue and sitemap tags. Search indexes one document per public map with its items, linked to the map page.
- `QuestionnaireReport` (`questionnaire_reports`, one per questionnaire, cascade delete) is the editorial analysis of a questionnaire: `title`, `titleStyled`, `lede`, `contentRich`, `keyFigures` (max 3, for the home block), `homeVariant`, `status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`), `publishedAt`.
- It can be published only when the questionnaire is `CLOSED`. The public page `/questionari/:slug/analisi` and the home teaser require report `PUBLISHED` and questionnaire `CLOSED`. CMS: `/cms/questionari/:id/analisi` (editor) and `/cms/questionari/:id/analisi/anteprima` (saved-version preview, also for drafts).
- Charts live inside `contentRich` as atom nodes: `questionnaireFigure` (attrs = `QuestionnaireFigureSpec`, `lib/questionnaire-reports/figure-spec.ts`) and `keyFigure` (`{ value, label }`). The spec stores only the choice of field, chart and presentation (exclusions, highlights, neutral option, groups, labels); figure data is never stored. `lib/questionnaire-reports/chart-compatibility.ts` lists the charts allowed per field type.
- Figure data is computed at render time from the responses (`service/figure-data.ts`, one builder per family: categories, diverging, grid, dumbbell, numeric, scatter, mirror, time), inside the cached public loader tagged with both the report tags and the questionnaire analysis tag. Figure DTOs carry percentages, medians and bins only: no counts, totals or base sizes reach the public payload (unit test enforced). Editors decide which charts are safe to publish for small samples; there is no automatic suppression in this path.
- Excluding an option recomputes the base for single choice; multiple-choice percentages always use everyone who answered the question. `describeQuestionnaireFigureBase` suggests the base note from visibility rules ("Base: chi ha risposto …").
- The CMS rich-text editor accepts `customBlocks` (extra TipTap nodes, toolbar items, node click handler); the report editor uses it for the chart picker with live preview (`questionnaireReports.previewFigure`). `PublicRichText` accepts `renderCustomBlock`, which splits the document into prose segments (max-w-3xl) and full-width figures.

## Questionnaire Drafts (In Progress)

- `QuestionnaireDraft` (`questionnaire_drafts`) holds one row per anonymous responder (`anonymousTokenHash`, same HMAC of the responder cookie as responses) per questionnaire: sanitized answers, `answeredCount`/`totalCount`, `currentStepIndex`, `furthestStepIndex` (definition step index; `steps.length` = review), `startedAt`, `lastSeenAt`. A row exists only while the person has not submitted: `submit()` deletes it in the same transaction that creates the response. Every row is therefore "started, not (yet) submitted"; there is no inactivity threshold and no automatic pruning.
- Client: `components/public/questionnaires/use-questionnaire-progress-sync.ts` saves through `public.questionnaires.saveProgress` while the form is open: immediately on start and on step change, debounced 3 s on answer changes, and on `pagehide` / `visibilitychange` hidden. Identical payloads are skipped and errors are swallowed. It uses a separate vanilla tRPC client (`lib/trpc/keepalive-client.ts`, `httpLink` + `fetch` with `keepalive: true`) so the last save survives page unload. "Ricomincia" sends `restart: true` with empty answers. The local IndexedDB draft stays the source for resuming on the same device; the server row is for editors only.
- Server: `saveProgress` (same-origin, rate limit `questionnaire-progress` 60/min) reads the existing responder cookie without minting one and returns `{ saved: false }` when the cookie is missing, the questionnaire is not `PUBLISHED`, a response already exists or the cleaned answers exceed 32 KB. `schema/partial-answers.ts` keeps only answers of visible, known fields with a valid shape (strings truncated to the field limit, no required/min checks). Progress is computed server-side with the current definition. The upsert is one SQL statement: `furthestStepIndex` only grows (`GREATEST`) unless `restart`, and the insert is skipped if a response for that token exists. Saving never sets `firstResponseAt`, so drafts do not lock the structure.
- CMS: tab "In corso" in questionnaire results (`questionnaires.getDraftsOverview`, `listDrafts`, `getDraftById`, `exportDraftsCsv`, `deleteDraft`, `deleteDrafts`; `ADMIN` only, exports and deletes are audited, deletes are hard deletes). Rows are "in progress", never labelled as abandoned: editors judge that themselves. Answers are read with the current definition; unknown keys are ignored.
- Filters (`schema/drafts.ts` `questionnaireDraftsFilterSchema`, pure where builder `repository/drafts-where.ts`, server-side against server time): `activity` (`all`, `active24h` = `lastSeenAt` within 24 h, `idle1d|idle7d|idle30d` = `lastSeenAt` older than 1/7/30 days), `minStepIndex` (`furthestStepIndex >= n`), `answeredOnly` (`answeredCount > 0`). They apply to list, per-section overview, filtered total, CSV export and bulk delete; the overview also returns the unfiltered `totalDraftCount`, and `responseCount` is never filtered. Bulk delete (`deleteDrafts`) deletes exactly the rows matching the current filter; the UI says "Elimina tutte" without filters and "Elimina le N filtrate" with them, and the confirmation names the active filters.
- CSV (`csv-drafts.ts`, shared helpers in `csv-format.ts` with the responses export): `Draft ID`, `Started at`, `Last activity at`, `Furthest section` (title), `Answered questions`, `Total questions`, then one column per question of the current definition, formatted and visibility-resolved like responses.

## Decision Boundaries

- Put business rules in `service`.
- Put database access in `repository`.
- Keep routers and App Router pages orchestration-only.
- Keep shared CMS UI in `components/cms` and domain-specific composition in `features/cms`.
- Keep shared public UI in `components/public`, separated by primitive/compound/section/page responsibility.
- Prefer extending existing shared helpers over duplicating list/query/error logic per resource.

## Issue Print Preview

La stampa è una vista dell'uscita, non una risorsa editoriale separata. La pagina dell'issue resta la fonte unica per contenuti, ordine e ruoli editoriali; le impostazioni di stampa sono salvate nell'issue e nei `printSettings` dei blocchi.

### Scope

Il numero cartaceo contiene per ora copertina, indice, gli articoli dei blocchi `opening`, `body`, `rupture`, `closing` (ognuno su una nuova pagina) le mappe (`map`) e le contro-formazioni (`course`), nell'ordine di `Issue.homeBlocks`, poi la quarta di copertina dal blocco `preview`. `questionnaireInvite` e `questionnaireReport` non vanno in stampa.

### Pipeline

```text
Issue + articoli dello speciale (prefetchIssuePrintData)
  -> buildPrintIssueDocument (lib/print, puro: sequenza, copertina, sillabazione)
  -> IssuePrintDocument (HTML semantico) + public/print/issue.css (CSS Paged Media)
  -> Vivliostyle Core nella pagina /cms/print/:id (impaginazione reale)
  -> resolvePrintPageReferences (numeri di pagina di indice e richiami)
  -> Chromium headless stampa la stessa pagina (?render=pdf) -> PDF delle pagine A5
  -> imposeBookletPdf (pdf-lib) -> libretto su fogli A4
```

- Formato unico (`lib/print/format.ts`, `printFormat`): pagine A5, libretto su fogli A4, testo a una colonna 9,5/13 pt (circa 70 caratteri per riga). Un solo foglio di stile, `public/print/issue.css`. Le misure che dipendono dalla pagina (capienza dell'indice, tavola e schede della mappa) stanno in `printFormat` e rispecchiano il CSS; in `issue.css` altezza pagina, riga del folio, QR e fascia del piede sono variabili (`--page-height`, `--folio-bottom`, `--qr-size`, `--footer-strip`).
- Immagini nel corpo (`lib/print/body-images.ts`): tutti gli articoli stampati, compresa l'anticipazione, escludono i nodi immagine dal rich text prima di comporlo. La foto d'apertura e l'immagine di copertina restano. Il vecchio campo `showBodyImages` rimane leggibile nei dati per compatibilità, ma non ha effetto e non compare più nel CMS.
- Formato carta: stampato fronte/retro (lato corto) su un foglio doppio della pagina e piegato. Il libretto viene completato con pagine bianche in coda fino a un multiplo di 4.
- Imposizione (`lib/server/print/booklet-pdf.ts`): Chromium arrotonda la carta di `size: A5` a punti interi (420 × 595,92 pt invece di 419,53 × 595,28) e Vivliostyle disegna la pagina da 148 × 210 mm dall'angolo in alto a sinistra, quindi a destra e in basso resta una striscia con lo sfondo della pagina ospite: ogni pagina viene incorporata ritagliata alla misura CSS (`cssPageBox`). Metà A4 è larga 148,5 mm, mentre l'A5 del viewer è 148 mm. La pagina incorporata viene ingrandita uniformemente del minimo necessario a coprire lo slot, con meno di 0,4 mm ritagliati sopra e sotto: il colore al vivo arriva fino al bordo, senza una striscia bianca sui lati delle pagine nere.
- Carta bianca: il fondo pagina non viene stampato, neanche in preview.
- Ogni elemento dello speciale apre su una nuova pagina, senza pagine bianche intermedie; le uniche bianche sono quelle prima della quarta di copertina o, senza quarta, quelle in coda al libretto.
- Foto stampate (copertina, aperture, anticipazione): a colori, in bianco e nero solo se `imageSettings.grayscale` dell'articolo è attivo (classe `.print-image--grayscale`); senza impostazioni restano in bianco e nero come sul sito. La foto di copertina configurata nell'uscita non ha impostazioni e resta in bianco e nero.
- Anticipazione del prossimo numero (`preview`, `PrintBackCover`): il blocco seleziona l'articolo d'apertura pubblicato dell'uscita successiva; il prefetch carica anche `contentRich` dal dettaglio CMS. Foto dell'articolo (se presente), titolo, meta, sommario come primo paragrafo e corpo reale condividono gabbia, scala e tipografia degli altri articoli. Il viewer parte da un estratto di una pagina con QR, poi prova a usare le pagine che mancano al multiplo di quattro per allungare l'estratto, lasciando almeno 600 caratteri da leggere online (`lib/print/preview-budget.ts`). Dopo aver stabilizzato il numero di fogli, una ricerca binaria sul budget (`lib/print/preview-fill.ts`) aggiunge altro testo finché sull'ultima pagina restano almeno due righe di respiro prima del QR: ogni prova è misurata nel DOM di Vivliostyle e non può creare una pagina in più. Il taglio cerca una frase conclusa vicino al limite (`lib/print/sentence-boundary.ts`). Se il testo è troppo breve per un rimando utile, stampa il corpo intero senza QR; le altre sezioni tagliate possono usare il posto residuo. Le pagine nominate `back-cover` non hanno folio; la testatina esterna dice solo "Nel prossimo numero". L'anticipazione si apre prima della quarta e termina sull'ultima pagina del libretto. Il colore viene dall'uscita successiva (`--print-back-cover-*` in `app/site.css`). Un articolo senza corpo viene segnalato dal preflight; `excludeFromPrint` esclude il blocco.
- Pagine recuperabili (`lib/print/closing-pages.ts`): dopo il primo layout, il viewer prova prima a usare le bianche necessarie al fascicolo per l'estratto dell'anticipazione, poi per restituire testo agli altri articoli tagliati con CTA, partendo dall'ultimo. Ogni prova allarga di una pagina il limite della sezione; viene accettata solo se sostituisce esattamente una bianca e la nuova pagina contiene almeno 18 righe. Altrimenti si ripristina il budget precedente. Se manca testo sufficiente nell'anticipazione, il QR viene tolto e il testo stampato per intero prima di tentare le altre sezioni. Se non c'è testo sufficiente nemmeno altrove, l'anteprima segnala che il libretto non può chiudere senza bianche e blocca l'export, anziché produrre un PDF con bianche nascoste. Senza anticipazione le eventuali bianche restano in coda all'imposizione.
- Testatine (`@top-left`/`@top-right` in `issue.css`): sul lato esterno, a 8 mm dal bordo come il folio (`--folio-bottom`), con margini alto e basso uguali (19 mm); la rubrica della sezione sulle pagine pari (`data-print-label`) e il titolo sulle dispari (`string-set` sui titoli). `string(…, first-except)` le toglie dalla pagina d'apertura, dove c'è il titolo grande; copertina, indice e pagine bianche non le hanno.
- Sommario degli articoli (`excerpt`): apre il testo come primo paragrafo, in testo normale con il capolettera (`lib/print/lead-paragraph.ts`), quindi viene sillabato e tagliato con il resto; negli articoli full screen resta invece sull'apertura, sempre in testo normale; resta separato solo nei richiami di copertina. Se l'iniziale ha un apostrofo dopo la lettera o una virgoletta prima, `lib/print/drop-cap.ts` tiene la punteggiatura nello stesso capolettera, senza alterare il contenuto salvato; negli altri casi resta il `::first-letter` CSS. Il preflight `empty-article` guarda il testo senza sommario (`hasText`).
- Indice (pagina 2): parte dal margine alto con la rubrica "In questo numero" (stile dei richiami di copertina), poi l'elenco tra due filetti; i titoli lunghi vanno a capo invece di essere troncati. L'anticipazione è l'ultima voce, con titolo e numero pagina come le altre, e punta alla sua prima pagina tramite `data-print-ref`.
- Ringraziamenti e citazione (`printSettings.acknowledgements`, `printSettings.showMenuQuote`, sezione "Cartaceo" dell'uscita): i ringraziamenti seguono l'elenco dopo tre righe di bianco, con la stessa rubrica e il testo in serif 8/11,5 pt (rich text, solo grassetto e corsivo; paragrafi senza rientro né spazio); la citazione del menu (`i18n.public.menu`, testo fisso, attiva per default) chiude da sola la pagina sul margine basso, in corsivo serif 11/14 pt con le parole chiave in rosso (`QUOTE_ACCENT_WORDS` in `lib/print/issue-document.ts`). Niente pagina in più: il preflight `crowded-toc` parte da 20 voci e ne toglie una stima per citazione e ringraziamenti (`lib/print/preflight.ts`).
- `stopWithSiteCta`: l'articolo occupa al massimo due pagine e chiude con "…"; il QR sta nel piede dell'ultima pagina, sulla riga del folio e sul lato opposto, dentro una fascia `print-footer-float` riservata da un page float (`float: block-end; float-reference: page`) che accorcia entrambe le colonne; punta a `/articoli/:slug`, con invito per tipo di contenuto ("Leggi l’intera intervista / l’intero contributo / … su"); altrimenti il testo continua nelle pagine successive.
- Adattamento a N pagine (`data-print-fit-pages`, `lib/print/fit.ts`, `lib/print/fit-dom.ts`): il viewer impagina, misura il testo (`data-print-fit-text`) finito oltre la pagina N, riduce il budget di caratteri e reimpagina con lo stesso Vivliostyle (massimo 4 passate). Il budget di una sezione si divide tra i suoi testi a riempimento: i testi brevi restano interi, i lunghi si spartiscono il resto. Preview e PDF passano dallo stesso ciclo.
- Recupero delle code corte (`lib/print/tighten.ts`): se un articolo completo sfora su una nuova pagina con al massimo 10 righe, il viewer prova in ordine spaziatura −0,25%, poi −0,5% (`data-print-tighten`), e tiene il primo livello che fa rientrare la coda; se nessuno basta, l'articolo torna com'era. Foto, interlinea e corpo non cambiano: tutte le foto d'apertura restano alte uguali. Massimo 24 passate di impaginazione in tutto, comprese le prove per recuperare bianche.
- Apertura senza testo (`lib/print/nudge.ts`): Vivliostyle a volte spinge tutto il testo alla pagina dopo quando il primo paragrafo, lungo, dovrebbe spezzarsi in uno spazio residuo corto (aperture con foto e occhiello lungo). Se la prima pagina di un articolo standard resta senza testo, il viewer prova spazi diversi sotto la testata (`data-print-nudge`: 4, 11, 15, 20, 25 mm al posto di 7) e tiene il primo che riporta il testo; altrimenti l'articolo torna com'era.
- Note (`lib/print/notes.ts`): le note del CMS (`noteReference`) e quelle scritte a mano (richiamo in apice nel testo e paragrafi finali che iniziano con lo stesso numero in apice) diventano note a piè di pagina Vivliostyle (`float: footnote`, classe `print-footnote`), sulla pagina del richiamo, sopra il folio; la numerazione riparte a ogni articolo. Il taglio dei testi (`data-print-fit-text`) non conta il testo delle note e non le accorcia mai.
- Contro-formazione (come nel mockup): due box grandi quanto la pagina. Nella prima la testata (titolo, occhiello, meta) e il primo incontro, che occupa tutto lo spazio restante; nella seconda gli altri incontri si dividono la pagina in altezze uguali e chiude il QR di piede verso `/contro-formazione/:slug`. Ogni incontro: divisore con numero rosso e titolo, poi estratto e testo (paragrafi e titoletti). Dopo l'impaginazione il viewer accorcia ogni testo con una ricerca binaria finché riempie il suo box (`data-print-fit-box`, `fitPrintBoxes`): i box hanno dimensione fissa, quindi non serve reimpaginare. Gli incontri archiviati non vanno in stampa.
- Layout articolo (`printSettings[articleId].layout`, default `default`): `fullscreen` dedica la prima pagina a foto, titolo, sommario (in testo normale, `.article__lead`) e meta, con la foto che spinge il testo al piede; il corpo parte dalla pagina successiva. `halfpage` (Mezza pagina): foto al vivo sui bordi alto e laterali (margini negativi, il bordo pagina la ritaglia con `overflow: clip` in `app/site.css`) e titolo occupano la metà superiore; il filetto sopra categoria e autore cade a metà pagina e il testo, sommario compreso, riempie la metà inferiore; niente nudge (`lib/print/fit-dom.ts`). Senza foto entrambi si stampano con il layout standard e il preflight lo segnala (`layout-without-image`, con il nome del layout). Un articolo full screen tagliato ha l'apertura più due pagine di testo.
- Logo in chiusura (`printSettings.showEndLogo`, su articoli diversi dal blocco `closing`, mappe e contro-formazioni): dopo l'impaginazione il viewer aggiunge il pittogramma rosso sul page box dell'ultima pagina della sezione (`lib/print/end-logo.ts`), fuori dal flusso, quindi l'impaginazione non cambia. Il blocco `closing` non ha il pittogramma né la relativa opzione nel CMS: prima dell'anticipazione il testo chiude da solo il dossier. Posizione, larghezza, traslazione e opacità degli altri loghi sono variabili di `.print-end-logo` in `app/site.css`.
- Tutti i QR portano i parametri UTM per Umami (`lib/print/campaign.ts`): `utm_source=cartaceo&utm_medium=qr&utm_campaign=numero-<n>&utm_content=qr_<articolo|mappa|contro_formazione|anteprima>`, con la campagna allineata ai link social (es. `numero-zero`).
- Presentazione articoli (`lib/print/article-presentation.ts`): etichetta e icona d'indice dalla categoria; i titoli "“Citazione”, Intervista a …" diventano titolo + sottotitolo; nelle interviste le domande (iniziale in grassetto seguita da testo corsivo, `lib/print/interview.ts`) hanno una riga di stacco.
- Mappa: apertura con tavola statica OpenStreetMap (stesse tile del sito, in scala di grigi) e marker numerati, poi tutte le schede su un'unica pagina. `buildPrintMapPlate` sceglie lo zoom più vicino che contiene tutti i punti e posiziona tile e marker in percentuale; `buildPrintMapDirectoryLayout` divide l'altezza della pagina tra le righe e calcola le righe di estratto (le misure rispecchiano `issue.css`); il QR apre il blocco mappa sulla pagina dell'uscita tramite l'ancora condivisa `getIssueBlockAnchorId`. Con `stopWithSiteCta` le schede non vengono stampate. Il PDF richiede accesso a internet per le tile.
- Le aperture dello speciale con fotografia prendono il colore del numero; gli articoli del corpo restano su fondo carta (`homeVariant`: `black` nero, `red` rosso, `default` nessun fondo).
- La sillabazione italiana è applicata lato server con trattini morbidi (`hyphen`), perché Chromium headless su Linux non ha dizionari.
- Nei titoli del cartaceo i composti con trattino breve (per esempio Sacca-Crocetta) usano un trattino non separabile in fase di rendering (`lib/print/title-compounds.ts`), senza alterare il titolo salvato o il testo visibile. I paragrafi del corpo non hanno rientro e si separano di mezza interlinea (`public/print/issue.css`).
- Preview e PDF usano lo stesso DOM paginato: il CSS della pagina ospite che tocca le misure (preflight Tailwind, zoom) è neutralizzato in `app/site.css`, e lo zoom della preview passa dall'opzione `zoom` di Vivliostyle. Anche il rendering PDF parte dal frame CSS della preview durante le passate Vivliostyle e passa al frame di stampa solo quando l'impaginazione è pronta; altrimenti la diversa geometria del contenitore può produrre un conteggio di pagine divergente.
- Il PDF è servito da `app/api/cms/print/[id]/pdf` (sempre il libretto impaginato, nessun parametro): è l'unica route non tRPC del CMS, perché restituisce un binario. Se fallisce, la toolbar mostra un errore in italiano.
- Render server (`lib/server/print/pdf.ts`): in produzione Chromium apre il viewer sull'app stessa in loopback (`http://127.0.0.1:$PORT`), non sul dominio pubblico, così il PDF non dipende da DNS, reverse proxy o rete esterna; `PRINT_RENDER_ORIGIN` lo sovrascrive. I cookie della richiesta vengono reimpostati solo per quell'host (mai inviati a tile o media di terzi). Timeout 180 s (`PRINT_PDF_TIMEOUT_MS`), come quello del viewer. Ogni render usa una cartella temporanea propria per profilo, `HOME`/XDG e crash dump di Chromium (l'utente `nextjs` del container non ha home: senza, il crash handler blocca l'avvio con `--database is required`); il `Dockerfile` crea comunque la home con `useradd -m`. In caso di errore il log `[cms-print] PDF export failed` indica la fase (`launch`, `open viewer`, `paginate`, `load assets`, `print`) e la causa.
- Vivliostyle Core è AGPL-3.0: viene usato solo nel CMS autenticato e nel rendering server del PDF, mai nel sito pubblico.

### Implementation boundary

Stessa issue, stessi blocchi e stessi contenuti producono lo stesso documento. Non esistono manifesti o edizioni persistite. I numeri di pagina derivano dal rendering paginato, non da stime sui caratteri.

## Related Docs

- `README.md`: local setup, commands, and workflow.
- `AGENTS.md`: repo-specific engineering rules.
- `docs/cms-ui.md`: CMS visual system and component governance.
- `docs/production-ops.md`: production runbook, deploy, backup, and disaster recovery.
