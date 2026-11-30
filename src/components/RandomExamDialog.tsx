import { useState } from "react";
import { RefreshCw, Shuffle } from "lucide-react";
import type { Question } from "@/lib/exam";
import { pickQuestionsForSlots, replacementCandidates, type QuestionSlotSpec, type SlotType } from "@/lib/exam-picker";
import { TagSelector } from "@/components/TagSelector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function makeSlots(count: number, prev: QuestionSlotSpec[]): QuestionSlotSpec[] {
  return Array.from({ length: count }, (_, i) => prev[i] ?? { type: "objective", tags: [] });
}

export function RandomExamDialog({ open, onOpenChange, questions, onConfirm }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  questions: Question[];
  onConfirm: (questionIds: string[]) => void;
}) {
  const existingTags = [...new Set(questions.flatMap((q) => q.tags))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const [countInput, setCountInput] = useState("5");
  const [globalTags, setGlobalTags] = useState<string[]>([]);
  const [slots, setSlots] = useState<QuestionSlotSpec[]>(() => makeSlots(5, []));
  const [picked, setPicked] = useState<(string | null)[]>(() => Array(5).fill(null));
  const [hasDrawn, setHasDrawn] = useState(false);

  const questionMap = new Map(questions.map((q) => [q.id, q]));

  function handleCountChange(raw: string) {
    setCountInput(raw);
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > 50) return;
    setSlots((prev) => makeSlots(n, prev));
    setPicked((prev) => Array.from({ length: n }, (_, i) => prev[i] ?? null));
  }

  function updateSlot(index: number, patch: Partial<QuestionSlotSpec>) {
    setSlots((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function drawAll() {
    setPicked(pickQuestionsForSlots(questions, slots, globalTags));
    setHasDrawn(true);
  }

  function rerollSlot(index: number) {
    const spec = slots[index];
    if (!spec) return;
    const alts = replacementCandidates(questions, spec, globalTags, picked, index);
    if (alts.length === 0) return;
    const chosen = alts[Math.floor(Math.random() * alts.length)];
    if (!chosen) return;
    setPicked((prev) => prev.map((id, i) => (i === index ? chosen.id : id)));
  }

  function replaceSlot(index: number, nextId: string) {
    if (!nextId) return;
    setPicked((prev) => prev.map((id, i) => (i === index ? nextId : id)));
  }

  const validIds = picked.filter((id): id is string => Boolean(id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Sortear prova por tags</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <div className="space-y-1.5">
              <Label htmlFor="random-count">Nº de questões</Label>
              <Input id="random-count" type="number" min={1} max={50} value={countInput} onChange={(e) => handleCountChange(e.target.value)} />
            </div>
            <TagSelector label="Tags para a prova toda (opcional)" value={globalTags} onChange={setGlobalTags} existingTags={existingTags} allowCreate={false} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <span className="text-sm font-medium">Configuração por questão</span>
            <Button type="button" size="sm" onClick={drawAll} disabled={questions.length === 0}>
              <Shuffle className="h-4 w-4" /> {hasDrawn ? "Sortear novamente" : "Sortear questões"}
            </Button>
          </div>

          <div className="space-y-3">
            {slots.map((slot, i) => {
              const drawnId = picked[i] ?? null;
              const drawn = drawnId ? questionMap.get(drawnId) : undefined;
              const alts = hasDrawn ? replacementCandidates(questions, slot, globalTags, picked, i) : [];
              return (
                <div key={i} className="space-y-2.5 rounded-md border bg-secondary/20 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">Questão {i + 1}</span>
                    <select aria-label={`Tipo da questão ${i + 1}`} className="h-8 rounded-md border bg-background px-2 text-xs" value={slot.type}
                      onChange={(e) => updateSlot(i, { type: e.target.value as SlotType })}>
                      <option value="objective">Objetiva</option>
                      <option value="subjective">Subjetiva</option>
                      <option value="any">Qualquer tipo</option>
                    </select>
                  </div>
                  <TagSelector label="Tags desta questão (opcional)" value={slot.tags} onChange={(tags) => updateSlot(i, { tags })} existingTags={existingTags} allowCreate={false} />
                  {hasDrawn && (
                    <div className="border-t pt-2">
                      {drawn ? (
                        <div className="space-y-2">
                          <p className="line-clamp-2 whitespace-pre-wrap break-words text-sm">{drawn.statement}</p>
                          <p className="text-xs text-muted-foreground">
                            {drawn.type === "objective" ? "Objetiva" : "Subjetiva"}
                            {drawn.tags.map((t) => ` · #${t}`).join("")}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button type="button" size="sm" variant="outline" className="h-8 text-xs" disabled={alts.length === 0} onClick={() => rerollSlot(i)}>
                              <RefreshCw className="h-3.5 w-3.5" /> Sortear outra
                            </Button>
                            {alts.length > 0 && (
                              <select aria-label={`Substituir questão ${i + 1}`} className="h-8 min-w-0 max-w-full flex-1 rounded-md border bg-background px-2 text-xs" value=""
                                onChange={(e) => replaceSlot(i, e.target.value)}>
                                <option value="">Substituir por outra ({alts.length} disponíveis)…</option>
                                {alts.map((alt) => (
                                  <option key={alt.id} value={alt.id}>
                                    {alt.statement.slice(0, 80)}{alt.statement.length > 80 ? "…" : ""}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-destructive">Nenhuma questão disponível para estes critérios.</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <DialogFooter className="flex flex-wrap items-center justify-between gap-2 sm:justify-between">
          <span className="text-xs text-muted-foreground">
            {hasDrawn ? `${validIds.length} de ${slots.length} questões sorteadas` : "Clique em Sortear questões para montar a seleção"}
          </span>
          <Button type="button" disabled={validIds.length === 0} onClick={() => { onConfirm(validIds); onOpenChange(false); }}>
            Usar na prova ({validIds.length})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}