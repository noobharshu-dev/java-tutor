import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AnswerRequestSchema, SessionRequestSchema } from "../lib/validation";
import { createRateLimiter, getClientIdentifier } from "../lib/rate-limit";

describe("AnswerRequestSchema", () => {
  it("accepts valid payloads, trims whitespace, and defaults reasoning", () => {
    const res = AnswerRequestSchema.safeParse({
      student_id: "  student-1  ",
      question_id: " q-str-1 ",
      option_id: " opt-2 ",
    });
    assert.equal(res.success, true);
    if (res.success) {
      assert.equal(res.data.student_id, "student-1");
      assert.equal(res.data.question_id, "q-str-1");
      assert.equal(res.data.option_id, "opt-2");
      assert.equal(res.data.reasoning, "");
    }
  });

  it("rejects reasoning over 500 characters", () => {
    const res = AnswerRequestSchema.safeParse({
      student_id: "student-1",
      question_id: "q-str-1",
      option_id: "opt-2",
      reasoning: "a".repeat(501),
    });
    assert.equal(res.success, false);
  });

  it("rejects empty question_id and invalid student_id characters", () => {
    const emptyQuestion = AnswerRequestSchema.safeParse({
      student_id: "student-1",
      question_id: "   ",
      option_id: "opt-1",
    });
    assert.equal(emptyQuestion.success, false);

    const invalidStudent = AnswerRequestSchema.safeParse({
      student_id: "student 1; DROP TABLE",
      question_id: "q-str-1",
      option_id: "opt-1",
    });
    assert.equal(invalidStudent.success, false);
  });
});

describe("SessionRequestSchema", () => {
  it("accepts valid session payloads and rejects invalid student_id", () => {
    const valid = SessionRequestSchema.safeParse({
      student_id: "alex.j_01",
      name: "  Alex  ",
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.student_id, "alex.j_01");
      assert.equal(valid.data.name, "Alex");
    }

    const invalid = SessionRequestSchema.safeParse({
      student_id: "bad/id",
    });
    assert.equal(invalid.success, false);
  });
});

describe("sliding-window rate limiter", () => {
  it("permits up to maxRequests, blocks the next, and resets after windowMs", () => {
    const limiter = createRateLimiter(
      { windowMs: 10_000, maxRequests: 3 },
      "test-sliding-window"
    );
    const t0 = 1_000_000;

    const r1 = limiter.check("client-a", t0);
    assert.equal(r1.allowed, true);
    assert.equal(r1.remaining, 2);

    const r2 = limiter.check("client-a", t0 + 1_000);
    assert.equal(r2.allowed, true);
    assert.equal(r2.remaining, 1);

    const r3 = limiter.check("client-a", t0 + 2_000);
    assert.equal(r3.allowed, true);
    assert.equal(r3.remaining, 0);

    const blocked = limiter.check("client-a", t0 + 3_000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.ok(blocked.resetInSeconds >= 1);

    // After windowMs elapses past t0, the oldest entry expires
    const afterWindow = limiter.check("client-a", t0 + 10_001);
    assert.equal(afterWindow.allowed, true);
  });

  it("extracts client identifier from headers with fallback", () => {
    const reqWithForwarded = new Request("http://localhost/api/answer", {
      headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
    });
    assert.equal(getClientIdentifier(reqWithForwarded, "student-1"), "203.0.113.10");

    const reqWithoutIp = new Request("http://localhost/api/answer");
    assert.equal(getClientIdentifier(reqWithoutIp, "student-1"), "student-1");
    assert.equal(getClientIdentifier(reqWithoutIp), "anonymous");
  });
});
