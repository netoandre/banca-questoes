import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useWebMCP } from "use-webmcp-tool";
import { supabase } from "@/integrations/supabase/client";
import { classesQuery, must } from "@/lib/data";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/turmas")({
  head: () => ({ meta: [{ title: "Turmas — Banca" }, { name: "description", content: "Suas turmas por semestre." }, { property: "og:title", content: "Turmas — Banca" }, { property: "og:description", content: "Organize suas turmas por semestre." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(classesQuery),
  component: Turmas,
});

function Turmas() {
  const { data: classes } = useSuspenseQuery(classesQuery);
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [semester, setSemester] = useState(() => { const d = new Date(); return `${d.getFullYear()}.${d.getMonth() < 6 ? 1 : 2}`; });
  const add = useMutation({
    mutationFn: async (input: { name: string; semester: string }) => {
      if (!input.name.trim()) throw new Error("Informe o nome da turma.");
      return must(await supabase.from("classes").insert({ name: input.name.trim(), semester: input.semester.trim() }));
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["classes"] }); toast.success("Turma criada"); },
    onError: (e) => toast.error(e.message),
  });
  const addingRef = useRef(false);
  async function addClass(input: { name: string; semester: string }) {
    if (addingRef.current) throw new Error("Uma turma já está sendo criada; tente novamente.");
    addingRef.current = true;
    try {
      return await add.mutateAsync(input);
    } finally {
      addingRef.current = false;
    }
  }
  const del = useMutation({
    mutationFn: async (id: string) => must(await supabase.from("classes").delete().eq("id", id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["classes"] }),
  });
  const bySem = classes.reduce<Record<string, typeof classes>>((acc, c) => { (acc[c.semester] ||= []).push(c); return acc; }, {});

  useWebMCP({
    name: "list_classes",
    description: "Lista as turmas exibidas na tela agrupadas por semestre.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () => runWebMCPTool("list_classes", () =>
      classes.length === 0 ? "Nenhuma turma cadastrada." : classes.map((c) => `${c.id}: ${c.name} (${c.semester})`).join("\n")),
  });

  useWebMCP({
    name: "add_class",
    description: "Cadastra uma nova turma na tela de turmas.",
    annotations: { untrustedContentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Nome da turma." },
        semester: { type: "string", description: "Semestre (ex.: 2026.2)." },
      },
      required: ["name", "semester"],
      additionalProperties: false,
    },
    execute: async ({ name: nextName, semester: nextSemester }: { name: string; semester: string }) =>
      runWebMCPTool("add_class", async () => {
        if (typeof nextName !== "string" || !nextName.trim()) throw new Error("Informe o nome da turma.");
        if (typeof nextSemester !== "string" || !nextSemester.trim()) throw new Error("Informe o semestre.");
        await addClass({ name: nextName, semester: nextSemester });
        return `Turma "${nextName.trim()}" (${nextSemester.trim()}) criada.`;
      }),
  });

  return (
    <div>
      <h1 className="text-3xl font-bold text-ink">Turmas</h1>
      <form className="paper mt-6 flex flex-wrap gap-2 p-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) addClass({ name, semester }).then(() => setName(""), () => {}); }}>
        <Input placeholder="Nome da turma (ex.: Cálculo I — Turma A)" value={name} onChange={(e) => setName(e.target.value)} className="min-w-56 flex-1" />
        <Input placeholder="Semestre" value={semester} onChange={(e) => setSemester(e.target.value)} className="w-28" />
        <Button type="submit" disabled={add.isPending}>Adicionar</Button>
      </form>
      {Object.keys(bySem).length === 0 && <p className="mt-8 text-muted-foreground">Nenhuma turma ainda.</p>}
      {Object.entries(bySem).map(([sem, list]) => (
        <section key={sem} className="mt-8">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent">Semestre {sem || "—"}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {list.map((c) => (
              <div key={c.id} className="paper flex items-center justify-between p-4">
                <span className="font-medium">{c.name}</span>
                <Button variant="ghost" size="icon" aria-label="Excluir" onClick={() => confirm("Excluir turma?") && del.mutate(c.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
