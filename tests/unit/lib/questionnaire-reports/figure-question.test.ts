import { describe, expect, it } from "vitest";

import { resolveFigureQuestion } from "@/lib/questionnaire-reports/figure-question";

describe("resolveFigureQuestion", () => {
  it("hides a question that repeats the title", () => {
    expect(
      resolveFigureQuestion(
        "Negli ultimi due anni le risorse sono",
        "Negli ultimi due anni le risorse a disposizione sono",
      ),
    ).toBeUndefined();
    expect(
      resolveFigureQuestion(
        "Gli obiettivi di chi finanzia coincidono con i bisogni del quartiere?",
        "Quanto gli obiettivi di chi finanzia coincidono con i bisogni che incontri?",
      ),
    ).toBeUndefined();
  });

  it("keeps a question that adds context to the title", () => {
    expect(
      resolveFigureQuestion(
        "Chi ha bisogno di un altro lavoro",
        "Hai bisogno di un altro lavoro per arrivare a fine mese?",
      ),
    ).toBe("Hai bisogno di un altro lavoro per arrivare a fine mese?");
    expect(
      resolveFigureQuestion(
        "Le ore lavorate davvero in una settimana",
        "Quante ore a settimana lavori davvero?",
      ),
    ).toBe("Quante ore a settimana lavori davvero?");
  });

  it("shows the question when there is no title and hides missing questions", () => {
    expect(resolveFigureQuestion("", "Perché lo fai?")).toBe("Perché lo fai?");
    expect(resolveFigureQuestion("Titolo", null)).toBeUndefined();
  });
});
