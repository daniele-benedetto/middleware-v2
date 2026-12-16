import {
  createQuestionnaireProgressPayload,
  getQuestionnaireProgressPayloadKey,
  shouldSendQuestionnaireProgress,
  toQuestionnaireProgressStepIndex,
} from "@/lib/questionnaires/progress-sync";
import { keepaliveFetch } from "@/lib/trpc/keepalive-client";
import {
  draftIds as ids,
  draftsDefinition,
} from "@/tests/unit/lib/server/modules/questionnaires/drafts-fixture";

describe("questionnaire progress sync helpers", () => {
  const definition = draftsDefinition();

  it("maps the review stop past the last step", () => {
    expect(toQuestionnaireProgressStepIndex(definition, 1)).toBe(1);
    expect(toQuestionnaireProgressStepIndex(definition, "review")).toBe(2);
  });

  it("builds payloads from normalized answers", () => {
    expect(
      createQuestionnaireProgressPayload(
        ids.questionnaire,
        definition,
        { [ids.works]: false, [ids.role]: ids.roleEducator, [ids.story]: "" },
        "review",
      ),
    ).toEqual({
      questionnaireId: ids.questionnaire,
      answers: { [ids.works]: false },
      stepIndex: 2,
      restart: false,
    });
  });

  it("skips payloads identical to the last one sent, unless restarting", () => {
    const payload = createQuestionnaireProgressPayload(ids.questionnaire, definition, {}, 0);
    const key = getQuestionnaireProgressPayloadKey(payload);

    expect(shouldSendQuestionnaireProgress(payload, null)).toBe(true);
    expect(shouldSendQuestionnaireProgress(payload, key)).toBe(false);
    expect(shouldSendQuestionnaireProgress({ ...payload, restart: true }, key)).toBe(true);
    expect(shouldSendQuestionnaireProgress({ ...payload, stepIndex: 1 }, key)).toBe(true);
  });

  it("sends tRPC requests with keepalive", async () => {
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);

    await keepaliveFetch("/api/trpc", { method: "POST" });

    expect(fetchMock).toHaveBeenCalledWith("/api/trpc", { method: "POST", keepalive: true });
    vi.unstubAllGlobals();
  });
});
