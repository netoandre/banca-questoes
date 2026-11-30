import { describe, expect, it } from "vitest";
import { parseQuestionsFromText } from "./question-parser";

describe("parseQuestionsFromText", () => {
  it("recognizes 1), 2-, Questão 3 headers and a), a., a - alternatives", () => {
    const text = `
1) Capital do Brasil?
a) Rio de Janeiro
b) Brasília
c) São Paulo

2- Qual planeta é o vermelho?
a. Terra
b. Marte
c. Júpiter

Questão 3: Quanto é 2 + 2?
a - 3
b - 4
c - 5
`;
    const qs = parseQuestionsFromText(text, "1-B\n2) B\nQuestão 3: B");
    expect(qs).toHaveLength(3);
    expect(qs[0]).toMatchObject({ type: "objective", statement: "Capital do Brasil?", options: ["Rio de Janeiro", "Brasília", "São Paulo"], correct_index: 1 });
    expect(qs[1]).toMatchObject({ type: "objective", statement: "Qual planeta é o vermelho?", options: ["Terra", "Marte", "Júpiter"], correct_index: 1 });
    expect(qs[2]).toMatchObject({ type: "objective", statement: "Quanto é 2 + 2?", options: ["3", "4", "5"], correct_index: 1 });
  });

  it("splits questions by —- / --- dividers and treats questions without alternatives as subjective", () => {
    const text = `
Explique a fotossíntese.
—-
Qual é o maior oceano?
a) Atlântico
b) Pacífico
---
Descreva a Revolução Francesa.
`;
    const qs = parseQuestionsFromText(text, "1) Produção de glicose com luz solar.\n2-B\n3) Queda da monarquia em 1789.");
    expect(qs).toHaveLength(3);
    expect(qs[0]).toMatchObject({ type: "subjective", statement: "Explique a fotossíntese.", options: [], correct_index: null, answer_key: "Produção de glicose com luz solar." });
    expect(qs[1]).toMatchObject({ type: "objective", statement: "Qual é o maior oceano?", options: ["Atlântico", "Pacífico"], correct_index: 1 });
    expect(qs[2]).toMatchObject({ type: "subjective", statement: "Descreva a Revolução Francesa.", answer_key: "Queda da monarquia em 1789." });
  });

  it("recognizes ordered answer key letters without numbering", () => {
    const text = `
1) Primeira
a) Um
b) Dois
2) Segunda
a) Três
b) Quatro
`;
    const qs = parseQuestionsFromText(text, "B A");
    expect(qs[0]?.correct_index).toBe(1);
    expect(qs[1]?.correct_index).toBe(0);
  });
});