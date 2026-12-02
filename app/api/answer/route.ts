import { NextResponse } from "next/server";
import { recordAnswer, getQuestion, getQuestions, SAMPLE_QUESTIONS } from "@/lib/store";
import { detectMisconception, diagnoseCorrectAnswerReasoning } from "@/lib/misconception";
import { AnswerRequestSchema } from "@/lib/validation";
import { answerRateLimiter, getClientIdentifier } from "@/lib/rate-limit";
import { AnswerResponse, DetectedMisconception } from "@/lib/types";

const CANONICAL_MISCONCEPTION_IDS = new Set([
  "M1",
  "M2",
  "M3",
  "M4",
  "M5",
  "M6",
  "M7",
  "M8",
]);

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const parsed = AnswerRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid request payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const clientId = getClientIdentifier(request, body.student_id);
  const rateLimit = answerRateLimiter.check(clientId);
  const rateLimitHeaders = {
    "X-RateLimit-Limit": String(rateLimit.limit),
    "X-RateLimit-Remaining": String(rateLimit.remaining),
  };

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: "Too many diagnostic requests. Please wait a moment and try again.",
        retry_after_seconds: rateLimit.resetInSeconds,
      },
      {
        status: 429,
        headers: {
          ...rateLimitHeaders,
          "Retry-After": String(rateLimit.resetInSeconds),
        },
      }
    );
  }

  try {
    const questionBank = getQuestions();
    const question =
      questionBank.find((q) => q.id === body.question_id) ||
      getQuestion(body.question_id) ||
      SAMPLE_QUESTIONS.find((q) => q.id === body.question_id);

    if (!question) {
      return NextResponse.json(
        { error: `Question not found: ${body.question_id}` },
        { status: 404, headers: rateLimitHeaders }
      );
    }

    const isCorrect = question.correct_option === body.option_id;
    let detectedMisconception: DetectedMisconception | null = null;

    if (!isCorrect) {
      const chosenOption =
        question.options.find((o) => o.id === body.option_id) || {
          id: body.option_id,
          text: body.option_id,
          misconception_id: null,
        };
      detectedMisconception = await detectMisconception(
        question,
        chosenOption,
        body.reasoning
      );
    } else if (body.reasoning) {
      detectedMisconception = await diagnoseCorrectAnswerReasoning(
        question,
        body.option_id,
        body.reasoning
      );
    }

    // Ensure student history analytics only stores canonical M1–M8 or "CUSTOM"
    const historySafeMisconception: DetectedMisconception | null = detectedMisconception
      ? {
          ...detectedMisconception,
          id: CANONICAL_MISCONCEPTION_IDS.has(detectedMisconception.id)
            ? detectedMisconception.id
            : "CUSTOM",
        }
      : null;

    const response: AnswerResponse = await recordAnswer(body, historySafeMisconception);

    return NextResponse.json(
      {
        ...response,
        misconception: detectedMisconception,
      },
      { headers: rateLimitHeaders }
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Invalid request payload or server error", details: String(error) },
      { status: 500, headers: rateLimitHeaders }
    );
  }
}
