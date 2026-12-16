import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema/definition";
import {
  QUESTIONNAIRE_PARTIAL_TEXT_MAX_LENGTH,
  getQuestionnairePartialAnswersSize,
  sanitizeQuestionnairePartialAnswers,
} from "@/lib/server/modules/questionnaires/schema/partial-answers";
import {
  draftIds as ids,
  draftsDefinition,
} from "@/tests/unit/lib/server/modules/questionnaires/drafts-fixture";

describe("sanitizeQuestionnairePartialAnswers", () => {
  const definition = draftsDefinition();

  it("uses a valid definition fixture", () => {
    expect(questionnaireDefinitionSchema.safeParse(definition).success).toBe(true);
  });

  it("keeps well-shaped visible answers without enforcing required fields", () => {
    expect(
      sanitizeQuestionnairePartialAnswers(definition, {
        [ids.works]: true,
        [ids.email]: "not-yet-an-email",
        [ids.hours]: ids.hoursUnknown,
        [ids.grid]: { [ids.gridRow]: ids.gridColumn },
        [ids.started]: "2026-01-02",
      }),
    ).toEqual({
      [ids.works]: true,
      [ids.email]: "not-yet-an-email",
      [ids.hours]: ids.hoursUnknown,
      [ids.grid]: { [ids.gridRow]: ids.gridColumn },
      [ids.started]: "2026-01-02",
    });
  });

  it("strips unknown keys, information fields and wrongly shaped values", () => {
    expect(
      sanitizeQuestionnairePartialAnswers(definition, {
        unknown: "x",
        [ids.info]: true,
        [ids.works]: "yes",
        [ids.hours]: "12",
        [ids.story]: "   ",
        [ids.started]: "not a date",
        [ids.grid]: { [ids.gridRow]: "nope", stray: ids.gridColumn },
        [ids.topics]: [ids.topicPay, ids.topicPay, "bogus", { other: "uno" }, { other: "due" }],
      }),
    ).toEqual({ [ids.topics]: [ids.topicPay, { other: "uno" }] });
  });

  it("drops answers to fields hidden by the logic", () => {
    expect(
      sanitizeQuestionnairePartialAnswers(definition, {
        [ids.works]: false,
        [ids.role]: ids.roleEducator,
      }),
    ).toEqual({ [ids.works]: false });
  });

  it("truncates free text to the field limit", () => {
    const result = sanitizeQuestionnairePartialAnswers(definition, {
      [ids.works]: true,
      [ids.story]: "x".repeat(50),
      [ids.role]: { other: "y".repeat(50) },
    });
    expect(result[ids.story]).toBe("x".repeat(20));
    expect(result[ids.role]).toEqual({ other: "y".repeat(10) });
  });

  it("caps free text without a declared maximum", () => {
    const withoutLimit = draftsDefinition();
    const story = withoutLimit.steps[1].fields[0];
    if (story.type !== "textarea") throw new Error("fixture changed");
    delete story.maxLength;
    const result = sanitizeQuestionnairePartialAnswers(withoutLimit, {
      [ids.story]: "z".repeat(QUESTIONNAIRE_PARTIAL_TEXT_MAX_LENGTH + 10),
    });
    expect(String(result[ids.story])).toHaveLength(QUESTIONNAIRE_PARTIAL_TEXT_MAX_LENGTH);
  });

  it("measures serialized size in bytes", () => {
    expect(getQuestionnairePartialAnswersSize({ a: "è" })).toBe(
      JSON.stringify({ a: "è" }).length + 1,
    );
  });
});
