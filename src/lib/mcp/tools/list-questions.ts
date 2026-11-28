import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_questions",
  title: "Listar questões",
  description: "Lista questões do banco do professor com busca opcional por enunciado ou tag.",
  inputSchema: {
    search: z.string().optional().describe("Texto para buscar no enunciado."),
    tag: z.string().optional().describe("Tag exata para filtrar (sem #)."),
    limit: z.number().int().min(1).max(100).optional().describe("Quantidade máxima de questões (padrão 30)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ search, tag, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Não autenticado." }], isError: true };
    const supabase = supabaseForUser(ctx);
    let query = supabase
      .from("questions")
      .select("id, type, statement, options, correct_index, answer_key, tags, adapted")
      .order("created_at", { ascending: false });
    if (search?.trim()) query = query.ilike("statement", `%${search.trim()}%`);
    if (tag?.trim()) query = query.contains("tags", [tag.trim().toLowerCase()]);
    const { data, error } = await query.limit(limit ?? 30);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const questions = (data ?? []).map((q) => ({
      id: String(q.id),
      type: String(q.type),
      statement: String(q.statement),
      options: Array.isArray(q.options) ? q.options.map(String) : [],
      correct_index: typeof q.correct_index === "number" ? q.correct_index : null,
      answer_key: String(q.answer_key ?? ""),
      tags: Array.isArray(q.tags) ? q.tags.map(String) : [],
      adapted: Boolean(q.adapted),
    }));
    const summary = questions.length === 0
      ? "Nenhuma questão encontrada."
      : questions.map((q) => `${q.id} [${q.type}${q.adapted ? ", adaptada" : ""}] ${q.statement.slice(0, 100)}`).join("\n");
    return { content: [{ type: "text", text: summary }], structuredContent: { questions } };
  },
});