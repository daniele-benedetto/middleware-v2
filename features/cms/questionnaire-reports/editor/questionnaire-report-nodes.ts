import { mergeAttributes, Node } from "@tiptap/core";

import { i18n } from "@/lib/i18n";
import {
  parseQuestionnaireFigureSpec,
  parseQuestionnaireKeyFigure,
  QUESTIONNAIRE_FIGURE_NODE_TYPE,
  QUESTIONNAIRE_KEY_FIGURE_NODE_TYPE,
  questionnaireFigureSpecSchema,
} from "@/lib/questionnaire-reports/figure-spec";

const figureSpecKeys = Object.keys(questionnaireFigureSpecSchema.shape);
const SERIALIZED_ATTRS = "data-attrs";

function readSerializedAttrs(element: HTMLElement): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(element.getAttribute(SERIALIZED_ATTRS) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function buildSerializedAttributes(keys: string[]) {
  return Object.fromEntries(
    keys.map((key) => [
      key,
      {
        default: null,
        renderHTML: () => ({}),
        parseHTML: (element: HTMLElement) => readSerializedAttrs(element)[key] ?? null,
      },
    ]),
  );
}

function describeFigure(attrs: unknown) {
  const text = i18n.cms.questionnaireReports;
  const spec = parseQuestionnaireFigureSpec(attrs);
  if (!spec) return { kicker: text.figureNodeKicker, title: text.figureNodeUntitled };
  return {
    kicker: `${text.figureNodeKicker} · ${text.charts[spec.chart]}`,
    title: spec.title || spec.kicker || text.figureNodeUntitled,
  };
}

export const QuestionnaireFigureNode = Node.create({
  name: QUESTIONNAIRE_FIGURE_NODE_TYPE,
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return buildSerializedAttributes(figureSpecKeys);
  },

  parseHTML() {
    return [{ tag: "div[data-questionnaire-figure]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { kicker, title } = describeFigure(node.attrs);
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-cms-block": "figure",
        "data-questionnaire-figure": "true",
        [SERIALIZED_ATTRS]: JSON.stringify(node.attrs),
        role: "button",
        tabindex: "0",
      }),
      ["span", { "data-cms-block-kicker": "true" }, kicker],
      ["span", { "data-cms-block-title": "true" }, title],
    ];
  },
});

export const QuestionnaireKeyFigureNode = Node.create({
  name: QUESTIONNAIRE_KEY_FIGURE_NODE_TYPE,
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return buildSerializedAttributes(["value", "label"]);
  },

  parseHTML() {
    return [{ tag: "div[data-questionnaire-key-figure]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const keyFigure = parseQuestionnaireKeyFigure(node.attrs);
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-cms-block": "key-figure",
        "data-questionnaire-key-figure": "true",
        [SERIALIZED_ATTRS]: JSON.stringify(node.attrs),
        role: "button",
        tabindex: "0",
      }),
      [
        "span",
        { "data-cms-block-kicker": "true" },
        i18n.cms.questionnaireReports.keyFigureNodeKicker,
      ],
      [
        "span",
        { "data-cms-block-title": "true" },
        keyFigure ? `${keyFigure.value} — ${keyFigure.label}` : "—",
      ],
    ];
  },
});

export const questionnaireReportEditorExtensions = [
  QuestionnaireFigureNode,
  QuestionnaireKeyFigureNode,
];
