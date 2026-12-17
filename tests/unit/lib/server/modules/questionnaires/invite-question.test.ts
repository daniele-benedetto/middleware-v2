import { describe, expect, it } from "vitest";

import { toQuestionnaireInviteQuestion } from "@/lib/server/modules/questionnaires/service/invite-question";

import type { QuestionnaireDefinition } from "@/lib/server/modules/questionnaires/schema";

const uuid = (value: number) => `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;
const rule = { fieldId: uuid(99), operator: "answered" };

function definition(steps: unknown[]) {
  return { version: 1, steps } as unknown as QuestionnaireDefinition;
}

const option = (id: number, label: string, extra: Record<string, unknown> = {}) => ({
  id: uuid(id),
  label,
  ...extra,
});

describe("toQuestionnaireInviteQuestion", () => {
  it("previews the first unconditional choice question, skipping open fields", () => {
    const result = toQuestionnaireInviteQuestion(
      definition([
        {
          id: uuid(1),
          fields: [
            { id: uuid(2), type: "information", label: "Premessa" },
            { id: uuid(3), type: "text", label: "Reparto" },
            {
              id: uuid(4),
              type: "singleChoice",
              label: "Che contratto hai?",
              options: [option(10, "Dipendente"), option(11, "Autonomo")],
            },
          ],
        },
      ]),
    );

    expect(result).toEqual({
      label: "Che contratto hai?",
      selection: "single",
      options: ["Dipendente", "Autonomo"],
      moreOptionsCount: 0,
    });
  });

  it("ignores conditional steps, fields and options", () => {
    const result = toQuestionnaireInviteQuestion(
      definition([
        {
          id: uuid(1),
          visibleWhen: rule,
          fields: [
            { id: uuid(2), type: "boolean", label: "Nascosta", trueLabel: "Sì", falseLabel: "No" },
          ],
        },
        {
          id: uuid(3),
          fields: [
            {
              id: uuid(4),
              type: "boolean",
              label: "Condizionale",
              trueLabel: "Sì",
              falseLabel: "No",
              visibleWhen: rule,
            },
            {
              id: uuid(5),
              type: "multipleChoice",
              label: "Cosa fai?",
              allowOther: true,
              options: [
                option(10, "Cura"),
                option(11, "Carte", { visibleWhen: rule }),
                option(12, "Turni"),
                option(13, "Pulizie"),
                option(14, "Magazzino"),
              ],
            },
          ],
        },
      ]),
    );

    expect(result).toEqual({
      label: "Cosa fai?",
      selection: "multiple",
      options: ["Cura", "Turni", "Pulizie", "Magazzino"],
      moreOptionsCount: 1,
    });
  });

  it("returns null when no closed question can be previewed", () => {
    expect(
      toQuestionnaireInviteQuestion(
        definition([
          { id: uuid(1), fields: [{ id: uuid(2), type: "textarea", label: "Racconta" }] },
        ]),
      ),
    ).toBeNull();
  });
});
