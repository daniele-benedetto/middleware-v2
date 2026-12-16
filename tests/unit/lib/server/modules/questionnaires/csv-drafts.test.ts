import { createQuestionnaireDraftsCsv } from "@/lib/server/modules/questionnaires/csv-drafts";
import {
  draftIds as ids,
  draftsDefinition,
} from "@/tests/unit/lib/server/modules/questionnaires/drafts-fixture";

function draft(
  overrides: Partial<Parameters<typeof createQuestionnaireDraftsCsv>[1][number]> = {},
) {
  return {
    id: "00000000-0000-4000-8000-0000000000aa",
    answers: {},
    answeredCount: 0,
    totalCount: 8,
    furthestStepIndex: 0,
    startedAt: new Date("2026-12-01T10:00:00.000Z"),
    lastSeenAt: new Date("2026-12-02T10:00:00.000Z"),
    ...overrides,
  };
}

function parseLine(line: string | undefined) {
  return [...(line ?? "").matchAll(/"((?:[^"]|"")*)"/g)].map((match) =>
    (match[1] ?? "").replaceAll('""', '"'),
  );
}

describe("createQuestionnaireDraftsCsv", () => {
  it("writes metadata columns followed by one column per question", () => {
    const [header] = createQuestionnaireDraftsCsv(draftsDefinition(), []).split("\r\n");

    expect(parseLine(header)).toEqual([
      "ID compilazione",
      "Iniziata il",
      "Ultima attività",
      "Sezione raggiunta",
      "Risposte date",
      "Domande totali",
      "Lavoro · Lavori nel sociale?",
      "Lavoro · Ruolo",
      "Lavoro · Temi",
      "step 1 · Racconta",
      "step 1 · Email",
      "step 1 · Ore",
      "step 1 · Griglia — Riga",
      "step 1 · Inizio",
    ]);
  });

  it("formats partial answers like the responses export", () => {
    const content = createQuestionnaireDraftsCsv(draftsDefinition(), [
      draft({
        answers: {
          [ids.works]: true,
          [ids.role]: { optionId: ids.roleEducator, other: "" },
          [ids.topics]: [ids.topicPay, { other: "Turni" }],
          [ids.story]: "=SUM(A1)",
        },
        answeredCount: 4,
        furthestStepIndex: 2,
      }),
      draft({ answers: { [ids.works]: false } }),
    ]);
    const [, first, second] = content.split("\r\n");

    expect(parseLine(first).slice(0, 10)).toEqual([
      "00000000-0000-4000-8000-0000000000aa",
      "2026-12-01T10:00:00.000Z",
      "2026-12-02T10:00:00.000Z",
      "Riepilogo prima dell'invio",
      "4",
      "8",
      "true",
      expect.any(String),
      expect.stringContaining("Paga"),
      "'=SUM(A1)",
    ]);
    expect(parseLine(second).slice(3, 8)).toEqual([
      "1. Lavoro",
      "0",
      "8",
      "false",
      "(non mostrata)",
    ]);
  });
});
