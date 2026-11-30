import { describe, expect, it } from "vitest";
import type { Question } from "./exam";
import { matchingQuestions, pickQuestionsForSlots, replacementCandidates } from "./exam-picker";

const q = (id: string, type: "objective" | "subjective", tags: string[]): Question => ({
  id, type, statement: `Enunciado ${id}`, options: type === "objective" ? ["a", "b", "c", "d"] : [],
  correct_index: type === "objective" ? 0 : null, answer_key: "", weight: 1, tags,
});

describe("exam-picker", () => {
  const bank = [
    q("o1", "objective", ["algebra", "facil"]),
    q("o2", "objective", ["algebra", "dificil"]),
    q("o3", "objective", ["geometria", "facil"]),
    q("s1", "subjective", ["algebra", "facil"]),
    q("s2", "subjective", ["historia"]),
  ];

  it("filters by global tags, per-slot tags, and question type", () => {
    const res = matchingQuestions(bank, { type: "objective", tags: ["facil"] }, ["algebra"]);
    expect(res.map((x) => x.id)).toEqual(["o1"]);
  });

  it("picks unique questions respecting slot type and tags, prioritizing constrained slots", () => {
    const slots = [
      { type: "objective" as const, tags: [] },
      { type: "objective" as const, tags: ["dificil"] },
      { type: "subjective" as const, tags: [] },
    ];
    for (let i = 0; i < 20; i++) {
      const picked = pickQuestionsForSlots(bank, slots, ["algebra"]);
      expect(picked).toEqual(["o1", "o2", "s1"]);
    }
  });

  it("returns null for slots with no available matching question", () => {
    const slots = [
      { type: "subjective" as const, tags: ["historia"] },
      { type: "subjective" as const, tags: ["historia"] },
    ];
    const picked = pickQuestionsForSlots(bank, slots, []);
    expect(picked.filter(Boolean)).toEqual(["s2"]);
    expect(picked.includes(null)).toBe(true);
  });

  it("lists unused matching alternatives for replacing a drawn question", () => {
    const picked: (string | null)[] = ["o1", "s1"];
    const alts = replacementCandidates(bank, { type: "objective", tags: [] }, ["algebra"], picked, 0);
    expect(alts.map((x) => x.id)).toEqual(["o2"]);
  });
});