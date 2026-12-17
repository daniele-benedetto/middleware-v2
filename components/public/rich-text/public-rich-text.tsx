import Image from "next/image";
import { Fragment, type ReactNode } from "react";

import { publicTypography } from "@/components/public/primitives";
import { TrackedExternalLink } from "@/components/public/tracked-external-link";
import { i18n } from "@/lib/i18n/public";
import { resolvePublicMediaUrl } from "@/lib/media/blob";
import { splitPrintDropCap } from "@/lib/print/drop-cap";
import { resolvePublicImageSettings } from "@/lib/public/image-settings";
import {
  isExternalRichTextLink,
  isPublicRichTextMarkType,
  isPublicRichTextNodeType,
  resolveSafeRichTextLinkHref,
} from "@/lib/rich-text/public-schema";
import { cn } from "@/lib/utils";

type RichTextMark = {
  type?: unknown;
  attrs?: unknown;
};

type RichTextNode = {
  type?: unknown;
  text?: unknown;
  attrs?: unknown;
  marks?: unknown;
  content?: unknown;
};

export type PublicRichTextCustomBlock = { type: string; attrs: unknown };

type PublicRichTextProps = {
  value: unknown;
  className?: string;
  dropCap?: boolean;
  renderCustomBlock?: (block: PublicRichTextCustomBlock, key: string) => ReactNode | undefined;
  textClassName?: string;
};

type PublicRichTextInlineProps = {
  value: unknown;
};

type NoteEntry = {
  number: number;
  contentRich: RichTextNode;
  node: RichTextNode;
};

type RenderContext = {
  noteNumbers: WeakMap<RichTextNode, number>;
  renderNoteReferences: boolean;
};

function getNoteReferenceId(number: number) {
  return `note-ref-${number}`;
}

function getNoteId(number: number) {
  return `note-${number}`;
}

function getNodeContent(node: RichTextNode): RichTextNode[] {
  return Array.isArray(node.content) ? (node.content as RichTextNode[]) : [];
}

function getHeadingLevel(node: RichTextNode): 2 | 3 {
  if (!node.attrs || typeof node.attrs !== "object") return 2;

  const level = (node.attrs as { level?: unknown }).level;
  return level === 3 ? 3 : 2;
}

function getImageAttrs(node: RichTextNode) {
  if (!node.attrs || typeof node.attrs !== "object") {
    return null;
  }

  const attrs = node.attrs as {
    src?: unknown;
    alt?: unknown;
    title?: unknown;
    imageSettings?: unknown;
  };

  if (typeof attrs.src !== "string" || !attrs.src) {
    return null;
  }

  return {
    src: resolvePublicMediaUrl(attrs.src) ?? attrs.src,
    alt: typeof attrs.alt === "string" ? attrs.alt : "",
    title: typeof attrs.title === "string" ? attrs.title : undefined,
    settings: resolvePublicImageSettings(attrs.imageSettings),
  };
}

function getNoteContentRich(node: RichTextNode): RichTextNode | null {
  if (!node.attrs || typeof node.attrs !== "object") {
    return null;
  }

  const contentRich = (node.attrs as { contentRich?: unknown }).contentRich;

  if (!contentRich || typeof contentRich !== "object") {
    return null;
  }

  return contentRich as RichTextNode;
}

function collectNotes(
  node: RichTextNode,
  entries: NoteEntry[],
  noteNumbers: WeakMap<RichTextNode, number>,
) {
  if (node.type === "noteReference") {
    const contentRich = getNoteContentRich(node);

    if (contentRich) {
      const number = entries.length + 1;
      entries.push({ number, contentRich, node });
      noteNumbers.set(node, number);
    }
  }

  getNodeContent(node).forEach((child) => collectNotes(child, entries, noteNumbers));
}

function renderMarks(children: ReactNode, marks: unknown): ReactNode {
  if (!Array.isArray(marks)) {
    return children;
  }

  return (marks as RichTextMark[]).reduce<ReactNode>((current, mark, index) => {
    if (!isPublicRichTextMarkType(mark.type)) return current;
    if (mark.type === "bold") return <strong key={index}>{current}</strong>;
    if (mark.type === "italic") return <em key={index}>{current}</em>;
    if (mark.type === "strike") return <s key={index}>{current}</s>;
    if (mark.type === "code") return <code key={index}>{current}</code>;
    if (mark.type === "link") {
      const href = resolveSafeRichTextLinkHref(
        mark.attrs && typeof mark.attrs === "object"
          ? (mark.attrs as { href?: unknown }).href
          : null,
      );

      if (!href) return current;

      const external = isExternalRichTextLink(href);

      return external ? (
        <TrackedExternalLink
          key={index}
          href={href}
          source="rich_text"
          target="_blank"
          rel="noopener noreferrer"
        >
          {current}
        </TrackedExternalLink>
      ) : (
        <a key={index} href={href}>
          {current}
        </a>
      );
    }
    return current;
  }, children);
}

function renderInlineNode(node: RichTextNode, key: string, context: RenderContext): ReactNode {
  if (typeof node.text === "string") {
    return <Fragment key={key}>{renderMarks(node.text, node.marks)}</Fragment>;
  }

  if (node.type === "hardBreak") {
    return <br key={key} />;
  }

  if (node.type === "noteReference") {
    if (!context.renderNoteReferences) {
      return null;
    }

    const number = context.noteNumbers.get(node);

    if (!number) {
      return null;
    }

    return (
      <sup key={key} id={getNoteReferenceId(number)} className="scroll-mt-24 align-super">
        <a
          href={`#${getNoteId(number)}`}
          aria-label={i18n.public.richText.noteReferenceAriaLabel(number)}
          className="font-heading text-[0.62em] font-black text-accent no-underline hover:text-foreground"
        >
          [{number}]
        </a>
      </sup>
    );
  }

  return renderInlineContent(node, key, context);
}

function renderInlineContent(
  node: RichTextNode,
  keyPrefix: string,
  context: RenderContext,
): ReactNode {
  return getNodeContent(node).map((child, index) =>
    renderInlineNode(child, `${keyPrefix}-${index}`, context),
  );
}

function renderBlockChildren(node: RichTextNode, key: string, context: RenderContext): ReactNode {
  return getNodeContent(node).map((child, index) =>
    renderBlockNode(child, `${key}-${index}`, context),
  );
}

const dropCapClassName =
  "float-left mt-[0.06em] mr-[0.08em] font-heading text-[4.1em] leading-[0.74] font-black text-accent";

function splitDropCap(text: string) {
  const split = splitPrintDropCap(text);
  if (split) return split;

  const match = text.match(/^\p{L}/u);
  return match ? { initial: match[0], rest: text.slice(match[0].length) } : null;
}

function renderDropCapParagraph(
  node: RichTextNode,
  key: string,
  context: RenderContext,
): ReactNode {
  const [first, ...following] = getNodeContent(node);
  const initial = typeof first?.text === "string" ? splitDropCap(first.text) : null;

  if (!first || !initial) {
    return renderBlockNode(node, key, context);
  }

  return (
    <p key={key}>
      <span className={dropCapClassName}>{initial.initial}</span>
      {renderMarks(initial.rest, first.marks)}
      {following.map((child, index) => renderInlineNode(child, `${key}-${index + 1}`, context))}
    </p>
  );
}

function renderTopLevelNode(
  node: RichTextNode,
  index: number,
  context: RenderContext,
  dropCap: boolean,
): ReactNode {
  const key = String(index);

  if (dropCap && index === 0 && node.type === "paragraph") {
    return renderDropCapParagraph(node, key, context);
  }

  return renderBlockNode(node, key, context);
}

function renderBlockNode(node: RichTextNode, key: string, context: RenderContext): ReactNode {
  if (!isPublicRichTextNodeType(node.type)) {
    return <Fragment key={key}>{renderInlineContent(node, key, context)}</Fragment>;
  }

  if (node.type === "paragraph") {
    return <p key={key}>{renderInlineContent(node, key, context)}</p>;
  }

  if (node.type === "heading") {
    const level = getHeadingLevel(node);
    const className = cn(
      "scroll-mt-24 font-heading font-black text-foreground [text-wrap:balance]",
      level === 2
        ? "text-[clamp(25px,2.4vw,34px)] leading-[1.08] tracking-[-0.025em]"
        : "text-[clamp(20px,1.7vw,25px)] leading-[1.18] tracking-[-0.015em]",
    );

    return level === 3 ? (
      <h3 key={key} className={className}>
        {renderInlineContent(node, key, context)}
      </h3>
    ) : (
      <h2 key={key} className={className}>
        {renderInlineContent(node, key, context)}
      </h2>
    );
  }

  if (node.type === "bulletList") {
    return (
      <ul key={key} className="list-disc pl-6">
        {renderBlockChildren(node, key, context)}
      </ul>
    );
  }

  if (node.type === "orderedList") {
    return (
      <ol key={key} className="list-decimal pl-6">
        {renderBlockChildren(node, key, context)}
      </ol>
    );
  }

  if (node.type === "listItem") {
    return <li key={key}>{renderBlockChildren(node, key, context)}</li>;
  }

  if (node.type === "blockquote") {
    return (
      <blockquote key={key} className="border-l-4 border-accent pl-5 italic">
        {renderBlockChildren(node, key, context)}
      </blockquote>
    );
  }

  if (node.type === "codeBlock") {
    return (
      <pre key={key} className="overflow-x-auto bg-foreground p-4 text-background">
        <code>
          {getNodeContent(node)
            .map((child) => (typeof child.text === "string" ? child.text : ""))
            .join("\n")}
        </code>
      </pre>
    );
  }

  if (node.type === "image") {
    const image = getImageAttrs(node);

    if (!image) {
      return null;
    }

    return (
      <figure key={key} className="aspect-video overflow-hidden">
        <Image
          src={image.src}
          alt={image.alt}
          title={image.title}
          width={1200}
          height={675}
          sizes="(min-width: 768px) 768px, 100vw"
          className={cn("h-full w-full", image.settings.grayscale && "grayscale")}
          style={{
            objectFit: image.settings.fit,
            objectPosition: `${image.settings.positionX}% ${image.settings.positionY}%`,
            transform: `scale(${image.settings.zoom / 100})`,
          }}
        />
      </figure>
    );
  }

  if (node.type === "noteReference") {
    return <Fragment key={key}>{renderInlineNode(node, key, context)}</Fragment>;
  }

  return <Fragment key={key}>{renderInlineContent(node, key, context)}</Fragment>;
}

function renderNotes(entries: NoteEntry[], context: RenderContext): ReactNode {
  if (entries.length === 0) {
    return null;
  }

  const noteContentContext = { ...context, renderNoteReferences: false };

  return (
    <section
      className="mt-12 border-t border-foreground pt-6"
      aria-labelledby="article-notes-title"
    >
      <h2
        id="article-notes-title"
        className="font-heading text-[13px] font-black tracking-[0.12em] text-foreground uppercase"
      >
        {i18n.public.richText.notesTitle}
      </h2>
      <ol className="mt-5 space-y-4 font-editorial text-[15px] leading-normal text-body-text">
        {entries.map((entry) => (
          <li
            key={`${entry.number}-${entry.node.attrs && typeof entry.node.attrs === "object" ? (entry.node.attrs as { id?: unknown }).id : "note"}`}
            id={getNoteId(entry.number)}
            className="scroll-mt-24"
          >
            <a
              href={`#${getNoteReferenceId(entry.number)}`}
              aria-label={i18n.public.richText.noteBackAriaLabel(entry.number)}
              className="mr-2 font-heading text-[12px] font-black text-accent no-underline hover:text-foreground"
            >
              {entry.number}.
            </a>
            <div className="inline [&_a]:underline [&_p]:inline">
              {getNodeContent(entry.contentRich).map((node, index) =>
                renderBlockNode(node, `note-${entry.number}-${index}`, noteContentContext),
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const proseClassName =
  "min-w-0 space-y-6 break-words [overflow-wrap:anywhere] [&_a]:break-words [&_a]:underline [&_blockquote]:my-9 [&_blockquote_p]:text-[clamp(18px,1.5vw,22px)] [&_blockquote_p]:leading-[1.45] [&_code]:break-words [&_code]:bg-surface [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-ui [&_code]:[overflow-wrap:anywhere] [&_figure]:my-10 [&_h2]:mt-12 [&_h2+*]:mt-4 [&_h3]:mt-9 [&_h3+*]:mt-3 [&_li]:my-2 [&_ol]:my-6 [&_strong]:font-bold [&_ul]:my-6";

type RichTextSegment =
  | { kind: "text"; nodes: Array<{ node: RichTextNode; index: number }> }
  | { kind: "custom"; content: ReactNode };

function toCustomBlock(node: RichTextNode): PublicRichTextCustomBlock | null {
  return typeof node.type === "string" && !isPublicRichTextNodeType(node.type)
    ? { type: node.type, attrs: node.attrs }
    : null;
}

function splitRichTextSegments(
  nodes: RichTextNode[],
  renderCustomBlock: NonNullable<PublicRichTextProps["renderCustomBlock"]>,
): RichTextSegment[] {
  const segments: RichTextSegment[] = [];
  nodes.forEach((node, index) => {
    const block = toCustomBlock(node);
    const content = block ? renderCustomBlock(block, `custom-${index}`) : undefined;
    if (content !== undefined) {
      segments.push({ kind: "custom", content });
      return;
    }
    const last = segments.at(-1);
    if (last?.kind === "text") last.nodes.push({ node, index });
    else segments.push({ kind: "text", nodes: [{ node, index }] });
  });
  return segments;
}

function SegmentedPublicRichText({
  root,
  className,
  textClassName,
  dropCap,
  renderCustomBlock,
}: {
  root: RichTextNode;
  className?: string;
  textClassName?: string;
  dropCap: boolean;
  renderCustomBlock: NonNullable<PublicRichTextProps["renderCustomBlock"]>;
}) {
  const noteEntries: NoteEntry[] = [];
  const noteNumbers = new WeakMap<RichTextNode, number>();
  collectNotes(root, noteEntries, noteNumbers);
  const context: RenderContext = { noteNumbers, renderNoteReferences: true };
  const segments = splitRichTextSegments(getNodeContent(root), renderCustomBlock);
  const textClasses = cn(publicTypography.editorialBody, proseClassName, textClassName);

  return (
    <div className={cn("min-w-0", className)}>
      {segments.map((segment, segmentIndex) =>
        segment.kind === "custom" ? (
          <Fragment key={`segment-${segmentIndex}`}>{segment.content}</Fragment>
        ) : (
          <div key={`segment-${segmentIndex}`} className={textClasses}>
            {segment.nodes.map(({ node, index }) =>
              renderTopLevelNode(node, index, context, dropCap),
            )}
          </div>
        ),
      )}
      {noteEntries.length > 0 ? (
        <div className={textClasses}>{renderNotes(noteEntries, context)}</div>
      ) : null}
    </div>
  );
}

export function PublicRichText({
  value,
  className,
  dropCap = false,
  renderCustomBlock,
  textClassName,
}: PublicRichTextProps) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const root = value as RichTextNode;

  if (renderCustomBlock) {
    return (
      <SegmentedPublicRichText
        root={root}
        className={className}
        textClassName={textClassName}
        dropCap={dropCap}
        renderCustomBlock={renderCustomBlock}
      />
    );
  }

  const noteEntries: NoteEntry[] = [];
  const noteNumbers = new WeakMap<RichTextNode, number>();
  collectNotes(root, noteEntries, noteNumbers);
  const context: RenderContext = { noteNumbers, renderNoteReferences: true };

  return (
    <div className={cn(publicTypography.editorialBody, proseClassName, className)}>
      {getNodeContent(root).map((node, index) => renderTopLevelNode(node, index, context, dropCap))}
      {renderNotes(noteEntries, context)}
    </div>
  );
}

export function PublicRichTextInline({ value }: PublicRichTextInlineProps) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const context: RenderContext = {
    noteNumbers: new WeakMap<RichTextNode, number>(),
    renderNoteReferences: false,
  };

  const blocks = getNodeContent(value as RichTextNode).filter(
    (node) => getNodeContent(node).length > 0,
  );

  return blocks.map((node, index) => (
    <Fragment key={index}>
      {index > 0 ? <br /> : null}
      {renderInlineContent(node, String(index), context)}
    </Fragment>
  ));
}
