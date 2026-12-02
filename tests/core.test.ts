import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getStaticConcepts,
  getStaticMisconceptions,
  getStaticQuestions,
  getStaticSeedStudents,
} from "../lib/static-data";
import {
  INITIAL_MASTERY,
  getInitialMastery,
  updateMastery,
  pickNextConcept,
} from "../lib/learner";
import { calculateSM2, createInitialSM2Item, getDueConcepts, getAllReviewSchedule } from "../lib/sm2";
import { validateQuestionShape, computeTargetDifficulty, nextQuestion } from "../lib/questions";
import { computeTeacherClassData } from "../lib/teacher";

describe("static-data cached loaders", () => {
  it("loads and memoizes concepts, misconceptions, questions, and seed students", () => {
    const concepts1 = getStaticConcepts();
    const concepts2 = getStaticConcepts();
    assert.ok(concepts1.length > 0);
    assert.equal(concepts1, concepts2);

    const misconceptions1 = getStaticMisconceptions();
    const misconceptions2 = getStaticMisconceptions();
    assert.ok(misconceptions1.length > 0);
    assert.equal(misconceptions1, misconceptions2);

    const questions1 = getStaticQuestions();
    const questions2 = getStaticQuestions();
    assert.ok(questions1.length > 0);
    assert.equal(questions1, questions2);

    const students1 = getStaticSeedStudents();
    const students2 = getStaticSeedStudents();
    assert.ok(students1.length > 0);
    assert.equal(students1, students2);
  });
});

describe("learner model", () => {
  it("initializes mastery to 0.3 for all concepts", () => {
    const mastery = getInitialMastery();
    const concepts = getStaticConcepts();
    assert.equal(Object.keys(mastery).length, concepts.length);
    for (const c of concepts) {
      assert.equal(mastery[c.id], INITIAL_MASTERY);
    }
  });

  it("updates mastery upward on correct answer and penalizes prerequisites on wrong answer", () => {
    const concepts = getStaticConcepts();
    const conceptWithPrereq = concepts.find((c) => c.prerequisites && c.prerequisites.length > 0);
    assert.ok(conceptWithPrereq, "Expected at least one concept with prerequisites");

    const prereqId = conceptWithPrereq.prerequisites[0];
    const start = getInitialMastery(concepts);
    const afterCorrect = updateMastery(start, conceptWithPrereq.id, true, concepts);
    assert.ok(afterCorrect[conceptWithPrereq.id] > start[conceptWithPrereq.id]);

    const afterWrong = updateMastery(afterCorrect, conceptWithPrereq.id, false, concepts);
    assert.ok(afterWrong[conceptWithPrereq.id] < afterCorrect[conceptWithPrereq.id]);
    assert.ok(afterWrong[prereqId] < afterCorrect[prereqId]);
  });

  it("picks an eligible concept with lowest mastery", () => {
    const concepts = getStaticConcepts();
    const mastery = getInitialMastery(concepts);
    const picked = pickNextConcept({ mastery }, concepts);
    assert.ok(picked);
    assert.ok(
      picked.prerequisites.every((p) => (mastery[p] ?? INITIAL_MASTERY) > 0.5),
      "Picked concept must have all prerequisites > 0.5"
    );
  });
});

describe("SM-2 spaced repetition", () => {
  it("advances interval and repetitions on correct answers and resets on wrong", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const item0 = createInitialSM2Item("operators", now);
    const item1 = calculateSM2(item0, true, now);
    assert.equal(item1.repetitions, 1);
    assert.equal(item1.interval, 1);

    const item2 = calculateSM2(item1, true, now);
    assert.equal(item2.repetitions, 2);
    assert.equal(item2.interval, 6);

    const itemReset = calculateSM2(item2, false, now);
    assert.equal(itemReset.repetitions, 0);
    assert.equal(itemReset.interval, 1);
  });

  it("filters due concepts and sorts review schedule", () => {
    const now = new Date("2026-01-10T00:00:00.000Z");
    const student = {
      sm2: {
        a: { repetitions: 1, interval: 1, easeFactor: 2.5, dueDate: "2026-01-09T00:00:00.000Z" },
        b: { repetitions: 2, interval: 6, easeFactor: 2.5, dueDate: "2026-01-13T00:00:00.000Z" },
      },
    };
    const due = getDueConcepts(student, now);
    assert.equal(due.length, 1);
    assert.equal(due[0].concept_id, "a");

    const schedule = getAllReviewSchedule(student, now);
    assert.equal(schedule.length, 2);
    assert.equal(schedule[0].concept_id, "a");
    assert.equal(schedule[0].due_in_days, 0);
    assert.equal(schedule[1].concept_id, "b");
    assert.equal(schedule[1].due_in_days, 3);
  });
});

describe("questions & teacher analytics", () => {
  it("validates all questions in data/questions.json", () => {
    const questions = getStaticQuestions();
    for (const q of questions) {
      assert.equal(validateQuestionShape(q), true, `Invalid question shape: ${q.id}`);
    }
  });

  it("computes target difficulty and selects next question", () => {
    const difficulty = computeTargetDifficulty(
      [
        { question_id: "q1", concept_id: "operators", correct: true },
        { question_id: "q2", concept_id: "operators", correct: true },
      ],
      "operators"
    );
    assert.equal(difficulty, 2);

    const q = nextQuestion({
      id: "test-student",
      mastery: getInitialMastery(),
      history: [],
    });
    assert.ok(q && q.id);
  });

  it("computes teacher class heatmap and top misconceptions", () => {
    const data = computeTeacherClassData();
    assert.ok(data.concepts.length > 0);
    assert.ok(data.students.length > 0);
    assert.ok(data.top_misconceptions.length <= 3);
  });
});
