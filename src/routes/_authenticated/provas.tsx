import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FileText, Plus, Search, Shuffle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useWebMCP } from "use-webmcp-tool";
import { supabase } from "@/integrations/supabase/client";
import { classesQuery, examsQuery, must, questionsQuery } from "@/lib/data";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import { ExamEditor, type ExamDraft } from "@/components/ExamEditor";
import { RandomExamDialog } from "@/components/RandomExamDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/provas")({
  head: () => ({ meta: [{ title: "Provas — Banca" }, { name: "description", content: "Avaliações por turma e semestre com versões embaralhadas e gabaritos salvos." }, { property: "og:title", content: "Provas — Banca" }, { property: "og:description", content: "Monte e organize suas avaliações por turma." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(examsQuery), context.queryClient.ensureQueryData(classesQuery), context.queryClient.ensureQueryData(questionsQuery)]),
  component: Provas,
});

function Provas() {
  const { data: exams } = useSuspenseQuery(examsQuery);
  const { data: classes } = useSuspenseQuery(classesQuery);
  const { data: questions } = useSuspenseQuery(questionsQuery);
  const qc = useQueryClient(); const navigate = useNavigate();
  const [draft, setDraft] = useState<ExamDraft | null>(null);
  const [randomOpen, setRandomOpen] = useState(false);
  const [search, setSearch] = useState(""); const [classId, setClassId] = useState("");
  const create = useMutation({
    mutationFn: async (): Promise<{ id: string }> => { if (!draft) throw new Error("Preencha a avaliação."); const { data, error } = await supabase.from("exams").insert({ ...draft, title: draft.title.trim() }).select("id").single(); if (error) throw new Error(error.message); if (!data) throw new Error("Não foi possível recuperar a prova salva."); return data; },
    onSuccess: async row => { await qc.invalidateQueries({ queryKey: ["exams"] }); setDraft(null); toast.success("Prova criada"); navigate({ to: "/provas/$examId", params: { examId: row.id } }); },
    onError: e => toast.error(e.message),
  });
  const del = useMutation({ mutationFn: async (id: string) => must(await supabase.from("exams").delete().eq("id", id)), onSuccess: () => qc.invalidateQueries({ queryKey: ["exams"] }), onError: e => toast.error(e.message) });
  const filtered = exams.filter(e => e.title.toLocaleLowerCase().includes(search.toLocaleLowerCase()) && (!classId || e.class_id === classId));

  useWebMCP({
    name: "list_exams",
    description: "Lista as provas visíveis na tela atual, respeitando busca e filtro de turma.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () => runWebMCPTool("list_exams", () =>
      filtered.length === 0 ? "Nenhuma prova visível." : filtered.map((e) => `${e.id}: ${e.title} (${e.question_ids.length} questões)`).join("\n")),
  });

  useWebMCP({
    name: "filter_exams",
    description: "Filtra as provas exibidas na tela por título e/ou ID da turma.",
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string", description: "Texto para buscar no título da prova (vazio para limpar)." },
        class_id: { type: "string", description: "ID da turma para filtrar (vazio para mostrar todas)." },
      },
      additionalProperties: false,
    },
    execute: ({ search: nextSearch, class_id: nextClassId }: { search?: string; class_id?: string }) =>
      runWebMCPTool("filter_exams", () => {
        if (nextSearch !== undefined && typeof nextSearch !== "string") throw new Error("Parâmetro search deve ser texto.");
        if (nextClassId !== undefined && typeof nextClassId !== "string") throw new Error("Parâmetro class_id deve ser texto.");
        if (nextClassId && !classes.some((c) => c.id === nextClassId)) throw new Error("Turma não encontrada.");
        if (nextSearch !== undefined) setSearch(nextSearch);
        if (nextClassId !== undefined) setClassId(nextClassId);
        return "Filtros de provas atualizados.";
      }),
  });

  return <div>
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <h1 className="text-3xl font-bold text-ink">Provas</h1>
      <div className="flex min-w-0 flex-wrap gap-2">
        <Button variant="outline" onClick={() => setRandomOpen(true)}><Shuffle /> Sortear por tags</Button>
        <Button onClick={() => setDraft({ title: "", header: "", class_id: classId || null, question_ids: [], question_weights: {}, order_by_weight: true })}><Plus /> Nova prova</Button>
      </div>
    </div>
    <div className="mt-6 flex flex-wrap gap-3"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Buscar provas" placeholder="Buscar avaliações…" className="pl-9" value={search} onChange={e => setSearch(e.target.value)} /></div><select aria-label="Filtrar por turma" className="h-10 max-w-full rounded-md border bg-background px-3 text-sm" value={classId} onChange={e => setClassId(e.target.value)}><option value="">Todas as turmas</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name} — {c.semester}</option>)}</select></div>
    <p className="mt-4 text-sm text-muted-foreground">{filtered.length} avaliação(ões)</p>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">{filtered.map(exam => { const c = classes.find(c => c.id === exam.class_id); return <div key={exam.id} className="paper flex items-start gap-3 p-5"><FileText className="mt-1 h-5 w-5 shrink-0 text-accent" /><Link to="/provas/$examId" params={{ examId: exam.id }} className="min-w-0 flex-1"><h2 className="break-words text-xl font-semibold text-ink">{exam.title}</h2><p className="mt-1 text-sm text-muted-foreground">{c ? `${c.name} · ${c.semester}` : "Sem turma"}</p><p className="mt-3 text-xs text-muted-foreground">{exam.question_ids.length} questões · {new Date(exam.created_at).toLocaleDateString("pt-BR")}</p></Link><Button variant="ghost" size="icon" aria-label={`Excluir ${exam.title}`} disabled={del.isPending} onClick={() => confirm("Excluir esta prova e todas as versões e gabaritos salvos?") && del.mutate(exam.id)}><Trash2 /></Button></div>; })}</div>
    {filtered.length === 0 && <div className="py-16 text-center"><FileText className="mx-auto h-10 w-10 text-muted-foreground" /><p className="mt-4 text-muted-foreground">{exams.length ? "Nenhuma avaliação encontrada." : "Nenhuma prova cadastrada."}</p></div>}
    <Dialog open={!!draft} onOpenChange={open => !open && !create.isPending && setDraft(null)}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Nova prova</DialogTitle></DialogHeader>{draft && <ExamEditor value={draft} onChange={setDraft} classes={classes} questions={questions} />}<DialogFooter><Button disabled={create.isPending || !draft?.title.trim()} onClick={() => create.mutate()}>{create.isPending ? "Salvando…" : "Salvar prova"}</Button></DialogFooter></DialogContent></Dialog>
    <RandomExamDialog open={randomOpen} onOpenChange={setRandomOpen} questions={questions} onConfirm={(question_ids) => {
      const question_weights = Object.fromEntries(question_ids.map((id) => [id, 1]));
      setDraft({ title: "", header: "", class_id: classId || null, question_ids, question_weights, order_by_weight: true });
    }} />
  </div>;
}