import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "create_class",
  title: "Criar turma",
  description: "Cadastra uma nova turma para o professor em um semestre.",
  inputSchema: {
    name: z.string().min(1).describe("Nome da turma (ex.: Cálculo I — Turma A)."),
    semester: z.string().min(1).describe("Semestre da turma (ex.: 2026.2)."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ name, semester }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Não autenticado." }], isError: true };
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("classes")
      .insert({ name: name.trim(), semester: semester.trim() })
      .select("id, name, semester")
      .single();
    if (error || !data) return { content: [{ type: "text", text: error?.message ?? "Não foi possível criar a turma." }], isError: true };
    const created = { id: String(data.id), name: String(data.name), semester: String(data.semester) };
    return { content: [{ type: "text", text: `Turma "${created.name}" (${created.semester}) criada.` }], structuredContent: { class: created } };
  },
});