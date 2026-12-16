import {
  ensureQuestionnaireResponder,
  hashQuestionnaireResponderCookie,
  hashQuestionnaireResponderToken,
  questionnaireResponderCookie,
  readQuestionnaireResponderTokenHash,
} from "@/lib/server/http/questionnaire-responder-cookie";

describe("questionnaire responder cookie", () => {
  beforeEach(() => {
    vi.stubEnv("QUESTIONNAIRE_TOKEN_SECRET", "test-questionnaire-token-secret");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("creates an HttpOnly responder cookie and returns only its hash", () => {
    const headers = new Headers();
    const responder = ensureQuestionnaireResponder(
      new Request("http://localhost:3000/api/trpc/public.questionnaires.initializeResponder"),
      headers,
    );
    const cookie = headers.get("set-cookie");

    expect(responder.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(cookie).toContain(`${questionnaireResponderCookie.name}=`);
    expect(cookie).toMatch(/Path=\/(;|$)/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain(`Max-Age=${questionnaireResponderCookie.maxAgeSeconds}`);
    expect(cookie).not.toContain("Secure");
  });

  it("reuses a valid existing cookie without issuing another one", () => {
    const token = "a".repeat(43);
    const headers = new Headers();
    const responder = ensureQuestionnaireResponder(
      new Request("http://localhost:3000/api/trpc", {
        headers: { cookie: `${questionnaireResponderCookie.name}=${token}` },
      }),
      headers,
    );

    expect(responder.tokenHash).toBe(hashQuestionnaireResponderToken(token));
    expect(headers.get("set-cookie")).toBeNull();
  });

  it("re-issues the same token on request and hashes raw cookie values", () => {
    const token = "b".repeat(43);
    const headers = new Headers();
    ensureQuestionnaireResponder(
      new Request("http://localhost:3000/api/trpc", {
        headers: { cookie: `${questionnaireResponderCookie.name}=${token}` },
      }),
      headers,
      { refresh: true },
    );

    expect(headers.get("set-cookie")).toContain(`${questionnaireResponderCookie.name}=${token};`);
    expect(hashQuestionnaireResponderCookie(token)).toBe(hashQuestionnaireResponderToken(token));
    expect(hashQuestionnaireResponderCookie("not-a-token")).toBeNull();
    expect(hashQuestionnaireResponderCookie(undefined)).toBeNull();
  });

  it("uses Secure only in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const headers = new Headers();

    ensureQuestionnaireResponder(new Request("https://example.test/api/trpc"), headers);

    expect(headers.get("set-cookie")).toContain("Secure");
  });

  it("fails closed when the hashing secret is unavailable", () => {
    vi.stubEnv("QUESTIONNAIRE_TOKEN_SECRET", "");

    expect(() => hashQuestionnaireResponderToken("a".repeat(43))).toThrow(
      "Questionnaire token secret is not configured",
    );
  });

  it("reads the responder hash without issuing a cookie", () => {
    const token = "b".repeat(43);
    const withCookie = new Request("http://localhost:3000/api/trpc", {
      headers: { cookie: `other=1; ${questionnaireResponderCookie.name}=${token}` },
    });

    expect(readQuestionnaireResponderTokenHash(withCookie)).toBe(
      hashQuestionnaireResponderToken(token),
    );
    expect(readQuestionnaireResponderTokenHash(new Request("http://localhost:3000/"))).toBeNull();
    expect(
      readQuestionnaireResponderTokenHash(
        new Request("http://localhost:3000/", {
          headers: { cookie: `${questionnaireResponderCookie.name}=short` },
        }),
      ),
    ).toBeNull();
  });
});
