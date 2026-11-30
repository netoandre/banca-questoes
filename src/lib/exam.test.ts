import { describe, expect, it } from "vitest";
import { answerKeyText, buildVersion, type Question } from "./exam";
import { generateExamVersions, validateExamQuestions } from "./exam-generation";

const q = (id: string, weight: number, type: "objective" | "subjective" = "objective"): Question => ({
  id, type, statement: id, options: type === "objective" ? ["certa", "b", "c", "d"] : [],
  correct_index: type === "objective" ? 0 : null, answer_key: "", weight, tags: [],
});

describe("buildVersion", () => {
  const qs = [q("a", 2), q("b", 1), q("c", 2), q("d", 1), q("s", 3, "subjective"), q("e", 1)];

  it("keeps questions of the same weight together, objectives before subjectives", () => {
    for (let i = 0; i < 20; i++) {
      const v = buildVersion(qs);
      expect(v.map((x) => x.weight)).toEqual([1, 1, 1, 2, 2, 3]);
      expect(v.at(-1)?.type).toBe("subjective");
    }
  });

  it("answer key letter always points to the original correct alternative", () => {
    for (let i = 0; i < 20; i++) {
      for (const it of buildVersion(qs).filter((x) => x.type === "objective")) {
        const pos = "ABCD".indexOf(it.correct_letter ?? "");
        expect(it.options[pos]).toBe("certa");
      }
    }
  });

  it("generates A and B using only selected questions and preserves their answer keys", () => {
    const rows = generateExamVersions("exam", ["a", "s"], qs, ["A", "B"]);
    expect(rows.map(r => r.label)).toEqual(["A", "B"]);
    for (const row of rows) {
      expect(row.exam_id).toBe("exam");
      expect(row.items.map(i => i.question_id).sort()).toEqual(["a", "s"]);
      const objective = row.items.find(i => i.question_id === "a");
      expect(objective?.options["ABCD".indexOf(objective.correct_letter ?? "")]).toBe("certa");
    }
  });

  it("does not change saved question content when the source is edited", () => {
    const source = q("source", 1);
    const row = generateExamVersions("exam", ["source"], [source], ["A"])[0];
    source.statement = "edited";
    source.options[0] = "changed";
    expect(row?.items[0]?.statement).toBe("source");
    expect(row?.items[0]?.options).toContain("certa");
  });

  it("includes expected subjective answers in the separate answer key", () => {
    const source = { ...q("s", 3, "subjective"), answer_key: "A fotossíntese produz glicose." };
    expect(answerKeyText(buildVersion([source]))).toContain("A fotossíntese produz glicose.");
  });

  it("rejects generation without selected questions", () => {
    expect(() => validateExamQuestions([], qs)).toThrow();
  });

  it("rejects generation when an objective question has no correct alternative", () => {
    expect(() => validateExamQuestions(["a"], [{ ...q("a", 1), correct_index: null }])).toThrow();
  });

  it("rejects deleted questions instead of silently omitting them", () => {
    expect(() => validateExamQuestions(["deleted"], qs)).toThrow();
  });

  it("uses per-exam weights and orders ascending when orderByWeight is true", () => {
    const weights = { a: 0.5, b: 2, c: 0.5, d: 1, s: 1, e: 2 };
    for (let i = 0; i < 20; i++) {
      const v = buildVersion(qs, { weights, orderByWeight: true });
      expect(v.map((x) => x.weight)).toEqual([0.5, 0.5, 1, 1, 2, 2]);
    }
  });

  it("allows free shuffling across weights when orderByWeight is false", () => {
    const weights = { a: 0.5, b: 1, c: 2, d: 3, s: 4, e: 5 };
    let sawNonAscending = false;
    for (let i = 0; i < 30; i++) {
      const v = buildVersion(qs, { weights, orderByWeight: false });
      const ws = v.map((x) => x.weight);
      if (ws.some((w, idx) => idx > 0 && w < (ws[idx - 1] ?? 0))) {
        sawNonAscending = true;
        break;
      }
    }
    expect(sawNonAscending).toBe(true);
  });

  it("distributes correct answer letters evenly instead of clumping on one letter", () => {
    const eight = Array.from({ length: 8 }, (_, i) => q(`q${i}`, 1));
    for (let run = 0; run < 20; run++) {
      const v = buildVersion(eight);
      const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
      for (const it of v) {
        if (it.correct_letter) counts[it.correct_letter] = (counts[it.correct_letter] ?? 0) + 1;
      }
      expect(counts).toEqual({ A: 2, B: 2, C: 2, D: 2 });
    }
  });

  it("varies correct letters across A and B versions", () => {
    const eight = Array.from({ length: 8 }, (_, i) => q(`q${i}`, 1));
    const [a, b] = generateExamVersions("exam", eight.map((x) => x.id), eight, ["A", "B"]);
    const mapA = new Map(a?.items.map((it) => [it.question_id, it.correct_letter]));
    let different = 0;
    for (const it of b?.items ?? []) {
      if (mapA.get(it.question_id) !== it.correct_letter) different++;
    }
    expect(different).toBeGreaterThanOrEqual(4);
  });
});
