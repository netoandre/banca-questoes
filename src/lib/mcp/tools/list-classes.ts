import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_classes",
  title: "Listar turmas",
  description: "Lista as turmas cadastradas do professor, opcionalmente filtradas por semestre.",
  inputSchema: {
    semester: z.string().optional().describe("Semestre para filtrar (ex.: 2026.2)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ semester }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Não autenticado." }], isError: true };
    const supabase = supabaseForUser(ctx);
    let query = supabase.from("classes").select("id, name, semester, created_at").order("semester", { ascending: false }).order("name");
    if (semester?.trim()) query = query.eq("semester", semester.trim());
    const { data, error } = await query.limit(100);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const classes = (data ?? []).map((c) => ({ id: String(c.id), name: String(c.name), semester: String(c.semester) }));
    const summary = classes.length === 0 ? "Nenhuma turma encontrada." : classes.map((c) => `${c.id}: ${c.name} (${c.semester})`).join("\n");
    return { content: [{ type: "text", text: summary }], structuredContent: { classes } };
  },
});