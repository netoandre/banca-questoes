import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "create_question",
  title: "Criar questão",
  description: "Adiciona uma nova questão objetiva ou subjetiva ao banco de questões do professor.",
  inputSchema: {
    type: z.enum(["objective", "subjective"]).describe("Tipo da questão: objective ou subjective."),
    statement: z.string().min(1).describe("Enunciado da questão."),
    options: z.array(z.string().min(1)).optional().describe("Alternativas (obrigatório para questões objetivas)."),
    correct_index: z.number().int().min(0).nullable().optional().describe("Índice (base 0) da alternativa correta para questões objetivas."),
    answer_key: z.string().optional().describe("Gabarito esperado para questões subjetivas."),
    tags: z.array(z.string().min(1)).optional().describe("Tags para organizar a questão."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ type, statement, options, correct_index, answer_key, tags }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Não autenticado." }], isError: true };
    const cleanOptions = type === "objective" ? (options ?? []).map((o) => o.trim()).filter(Boolean) : [];
    if (type === "objective" && cleanOptions.length < 2) {
      return { content: [{ type: "text", text: "Questões objetivas precisam de pelo menos 2 alternativas." }], isError: true };
    }
    const cleanCorrect = type === "objective" && typeof correct_index === "number" && correct_index >= 0 && correct_index < cleanOptions.length
      ? correct_index
      : null;
    const cleanTags = [...new Set((tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean))];
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("questions")
      .insert({
        type,
        statement: statement.trim(),
        options: cleanOptions,
        correct_index: cleanCorrect,
        answer_key: type === "subjective" ? (answer_key ?? "").trim() : "",
        tags: cleanTags,
      })
      .select("id, type, statement, tags")
      .single();
    if (error || !data) return { content: [{ type: "text", text: error?.message ?? "Não foi possível criar a questão." }], isError: true };
    const created = {
      id: String(data.id),
      type: String(data.type),
      statement: String(data.statement),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    };
    return { content: [{ type: "text", text: `Questão criada (${created.id}).` }], structuredContent: { question: created } };
  },
});