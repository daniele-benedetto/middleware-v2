"use client";

import { ChartColumn, Hash } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { i18n } from "@/lib/i18n";
import {
  parseQuestionnaireFigureSpec,
  parseQuestionnaireKeyFigure,
  QUESTIONNAIRE_FIGURE_NODE_TYPE,
  QUESTIONNAIRE_KEY_FIGURE_NODE_TYPE,
  type QuestionnaireFigureSpec,
  type QuestionnaireKeyFigure,
} from "@/lib/questionnaire-reports/figure-spec";

import { FigureDialog } from "../components/figure-dialog";
import { KeyFigureDialog } from "../components/key-figure-dialog";

import { questionnaireReportEditorExtensions } from "./questionnaire-report-nodes";

import type { CmsRichTextCustomBlocks } from "@/components/cms/primitives/rich-text-editor";
import type { Editor } from "@tiptap/react";

type DialogState =
  | { kind: "figure"; pos: number | null; spec: QuestionnaireFigureSpec | null; key: number }
  | { kind: "keyFigure"; pos: number | null; value: QuestionnaireKeyFigure | null; key: number }
  | null;

function writeNode(editor: Editor, pos: number | null, type: string, attrs: object) {
  if (pos === null) {
    editor.chain().focus().insertContent({ type, attrs }).run();
    return;
  }
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, attrs));
}

function removeNode(editor: Editor, pos: number | null) {
  if (pos === null) return;
  const node = editor.state.doc.nodeAt(pos);
  if (node) editor.view.dispatch(editor.state.tr.delete(pos, pos + node.nodeSize));
}

export function useQuestionnaireReportBlocks(questionnaireId: string) {
  const text = i18n.cms.questionnaireReports;
  const editorRef = useRef<Editor | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);

  const customBlocks = useMemo<CmsRichTextCustomBlocks>(
    () => ({
      extensions: questionnaireReportEditorExtensions,
      toolbarItems: [
        {
          id: "questionnaire-figure",
          label: text.insertFigure,
          icon: <ChartColumn className="h-3.5 w-3.5" />,
          onClick: (editor) => {
            editorRef.current = editor;
            setDialog({ kind: "figure", pos: null, spec: null, key: Date.now() });
          },
        },
        {
          id: "questionnaire-key-figure",
          label: text.insertKeyFigure,
          icon: <Hash className="h-3.5 w-3.5" />,
          onClick: (editor) => {
            editorRef.current = editor;
            setDialog({ kind: "keyFigure", pos: null, value: null, key: Date.now() });
          },
        },
      ],
      onNodeClick: (editor, node, pos) => {
        editorRef.current = editor;
        if (node.type.name === QUESTIONNAIRE_FIGURE_NODE_TYPE) {
          setDialog({
            kind: "figure",
            pos,
            spec: parseQuestionnaireFigureSpec(node.attrs),
            key: Date.now(),
          });
          return true;
        }
        if (node.type.name === QUESTIONNAIRE_KEY_FIGURE_NODE_TYPE) {
          setDialog({
            kind: "keyFigure",
            pos,
            value: parseQuestionnaireKeyFigure(node.attrs),
            key: Date.now(),
          });
          return true;
        }
        return false;
      },
    }),
    [text.insertFigure, text.insertKeyFigure],
  );

  const close = () => setDialog(null);
  const commit = (type: string, attrs: object) => {
    if (editorRef.current && dialog) writeNode(editorRef.current, dialog.pos, type, attrs);
    close();
  };
  const remove = () => {
    if (editorRef.current && dialog) removeNode(editorRef.current, dialog.pos);
    close();
  };
  const onOpenChange = (open: boolean) => {
    if (!open) close();
  };

  const dialogs =
    dialog?.kind === "figure" ? (
      <FigureDialog
        key={dialog.key}
        open
        questionnaireId={questionnaireId}
        initialSpec={dialog.spec}
        onOpenChange={onOpenChange}
        onSubmit={(spec) => commit(QUESTIONNAIRE_FIGURE_NODE_TYPE, spec)}
        onRemove={dialog.pos === null ? undefined : remove}
      />
    ) : dialog?.kind === "keyFigure" ? (
      <KeyFigureDialog
        key={dialog.key}
        open
        initialValue={dialog.value}
        onOpenChange={onOpenChange}
        onSubmit={(value) => commit(QUESTIONNAIRE_KEY_FIGURE_NODE_TYPE, value)}
        onRemove={dialog.pos === null ? undefined : remove}
      />
    ) : null;

  return { customBlocks, dialogs };
}
