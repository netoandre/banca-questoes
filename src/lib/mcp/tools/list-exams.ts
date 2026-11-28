import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_exams",
  title: "Listar provas",
  description: "Lista as provas cadastradas do professor, opcionalmente filtradas por turma.",
  inputSchema: {
    class_id: z.string().uuid().optional().describe("ID da turma para filtrar."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ class_id }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Não autenticado." }], isError: true };
    const supabase = supabaseForUser(ctx);
    let query = supabase
      .from("exams")
      .select("id, title, class_id, question_ids, order_by_weight, created_at")
      .order("created_at", { ascending: false });
    if (class_id) query = query.eq("class_id", class_id);
    const { data, error } = await query.limit(100);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const exams = (data ?? []).map((e) => ({
      id: String(e.id),
      title: String(e.title),
      class_id: e.class_id ? String(e.class_id) : null,
      question_count: Array.isArray(e.question_ids) ? e.question_ids.length : 0,
      order_by_weight: Boolean(e.order_by_weight),
      created_at: String(e.created_at),
    }));
    const summary = exams.length === 0
      ? "Nenhuma prova encontrada."
      : exams.map((e) => `${e.id}: ${e.title} (${e.question_count} questões)`).join("\n");
    return { content: [{ type: "text", text: summary }], structuredContent: { exams } };
  },
});