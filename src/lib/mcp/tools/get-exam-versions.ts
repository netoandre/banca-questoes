import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_exam_versions",
  title: "Ver versões e gabaritos da prova",
  description: "Lista as versões geradas de uma prova específica com seus respectivos gabaritos salvos.",
  inputSchema: {
    exam_id: z.string().uuid().describe("ID da prova."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ exam_id }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Não autenticado." }], isError: true };
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("exam_versions")
      .select("id, label, items, created_at")
      .eq("exam_id", exam_id)
      .order("label");
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const versions = (data ?? []).map((v) => {
      const rawItems = Array.isArray(v.items) ? (v.items as Record<string, unknown>[]) : [];
      const answers = rawItems.map((item, idx) => ({
        number: idx + 1,
        type: String(item["type"] ?? "objective"),
        weight: typeof item["weight"] === "number" ? item["weight"] : 1,
        correct_letter: typeof item["correct_letter"] === "string" ? item["correct_letter"] : null,
        answer_key: typeof item["answer_key"] === "string" ? item["answer_key"] : "",
      }));
      return { id: String(v.id), label: String(v.label), question_count: answers.length, answers };
    });
    const summary = versions.length === 0
      ? "Nenhuma versão gerada para esta prova."
      : versions.map((v) => `Versão ${v.label} (${v.question_count} questões): ${v.answers.map((a) => `${a.number}-${a.correct_letter ?? "subjetiva"}`).join(", ")}`).join("\n");
    return { content: [{ type: "text", text: summary }], structuredContent: { versions } };
  },
});