import fs from "fs";
import path from "path";
import type { Concept, Misconception, Question } from "./types";

export interface SeedStudent {
  id: string;
  name: string;
  misconception_id: string;
  mastery: Record<string, number>;
}

let cachedConcepts: Concept[] | null = null;
let cachedMisconceptions: Misconception[] | null = null;
let cachedQuestions: Question[] | null = null;
let cachedSeedStudents: SeedStudent[] | null = null;

function readJsonFile<T>(filename: string): T {
  const filePath = path.join(process.cwd(), "data", filename);
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

export function getStaticConcepts(): Concept[] {
  if (!cachedConcepts) {
    cachedConcepts = readJsonFile<Concept[]>("concepts.json");
  }
  return cachedConcepts;
}

export function getStaticMisconceptions(): Misconception[] {
  if (!cachedMisconceptions) {
    cachedMisconceptions = readJsonFile<Misconception[]>("misconceptions.json");
  }
  return cachedMisconceptions;
}

export function getStaticQuestions(): Question[] {
  if (!cachedQuestions) {
    try {
      cachedQuestions = readJsonFile<Question[]>("questions.json");
    } catch (err) {
      console.error("Failed to load /data/questions.json:", err);
      return [];
    }
  }
  return cachedQuestions;
}

export function getStaticSeedStudents(): SeedStudent[] {
  if (!cachedSeedStudents) {
    cachedSeedStudents = readJsonFile<SeedStudent[]>("seed-students.json");
  }
  return cachedSeedStudents;
}
