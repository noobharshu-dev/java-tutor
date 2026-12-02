import type { TeacherResponse } from "./types";
import {
  getStaticConcepts,
  getStaticMisconceptions,
  getStaticSeedStudents,
  type SeedStudent,
} from "./static-data";

export type { SeedStudent };

export function computeTeacherClassData(): TeacherResponse {
  const seedStudents = getStaticSeedStudents();
  const concepts = getStaticConcepts();
  const misconceptions = getStaticMisconceptions();

  // Heatmap rows
  const students = seedStudents.map((s) => ({
    name: s.name,
    mastery: s.mastery,
  }));

  // Misconception counts
  const counts: Record<string, number> = {};
  for (const s of seedStudents) {
    if (s.misconception_id) {
      counts[s.misconception_id] = (counts[s.misconception_id] || 0) + 1;
    }
  }

  const total = seedStudents.length || 1;
  const top_misconceptions = misconceptions
    .map((m) => {
      const c = counts[m.id] || 0;
      const percent = Math.round((c / total) * 100);
      return {
        id: m.id,
        name: m.name,
        percent,
      };
    })
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 3);

  return {
    concepts: concepts.map((c) => c.id),
    students,
    top_misconceptions,
  };
}
