import { shuffle, type Question, type QuestionType } from "./exam";

export type SlotType = QuestionType | "any";

export interface QuestionSlotSpec {
  type: SlotType;
  tags: string[];
}

export function matchingQuestions(
  questions: Question[],
  spec: QuestionSlotSpec,
  globalTags: string[],
  excludeIds: ReadonlySet<string> = new Set(),
): Question[] {
  const requiredTags = [...new Set([...globalTags, ...spec.tags])];
  return questions.filter((q) => {
    if (excludeIds.has(q.id)) return false;
    if (spec.type !== "any" && q.type !== spec.type) return false;
    if (requiredTags.length > 0 && !requiredTags.every((t) => q.tags.includes(t))) return false;
    return true;
  });
}

export function pickQuestionsForSlots(
  questions: Question[],
  slots: QuestionSlotSpec[],
  globalTags: string[],
  rand: () => number = Math.random,
): (string | null)[] {
  const result: (string | null)[] = Array(slots.length).fill(null);
  const used = new Set<string>();

  const order = shuffle(
    slots.map((_, idx) => idx),
    rand,
  ).sort((a, b) => {
    const slotA = slots[a];
    const slotB = slots[b];
    const ca = slotA ? matchingQuestions(questions, slotA, globalTags).length : 0;
    const cb = slotB ? matchingQuestions(questions, slotB, globalTags).length : 0;
    return ca - cb;
  });

  for (const idx of order) {
    const spec = slots[idx];
    if (!spec) continue;
    const candidates = matchingQuestions(questions, spec, globalTags, used);
    if (candidates.length === 0) {
      result[idx] = null;
      continue;
    }
    const chosen = candidates[Math.floor(rand() * candidates.length)];
    if (chosen) {
      result[idx] = chosen.id;
      used.add(chosen.id);
    }
  }
  return result;
}

export function replacementCandidates(
  questions: Question[],
  spec: QuestionSlotSpec,
  globalTags: string[],
  pickedIds: (string | null)[],
  slotIndex: number,
): Question[] {
  const exclude = new Set<string>();
  pickedIds.forEach((id, idx) => {
    if (id && idx !== slotIndex) exclude.add(id);
  });
  const currentId = pickedIds[slotIndex];
  if (currentId) exclude.add(currentId);
  return matchingQuestions(questions, spec, globalTags, exclude);
}