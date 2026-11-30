import { LETTERS, type QuestionType } from "./exam";

export interface ParsedQuestion {
  type: QuestionType;
  statement: string;
  options: string[];
  correct_index: number | null;
  answer_key: string;
}

const SEPARATOR_LINE = /^\s*(?:[-—–]{2,}|[_*=]{3,})\s*$/;
const QUESTION_HEADER = /^\s*(?:quest[aã]o\s+(\d+)\s*[:.)\-–—]?|(\d+)\s*[.)\-–—:])\s*(.*)$/i;
const OPTION_LINE = /^\s*(?:\(([a-jA-J])\)|([a-jA-J])\s*[.)\-–—])\s+(.*)$/;
const GABARITO_HEADER = /^\s*gabarito\s*[:\-–—]?\s*(.*)$/i;

interface RawBlock {
  number: number | null;
  lines: string[];
}

function splitIntoBlocks(text: string): RawBlock[] {
  const chunks = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: RawBlock[] = [];
  let current: RawBlock | null = null;

  const pushCurrent = () => {
    if (current && current.lines.some((l) => l.trim().length > 0)) {
      blocks.push(current);
    }
    current = null;
  };

  for (const line of chunks) {
    if (SEPARATOR_LINE.test(line)) {
      pushCurrent();
      continue;
    }
    const header = line.match(QUESTION_HEADER);
    if (header) {
      pushCurrent();
      const num = Number(header[1] ?? header[2]);
      const rest = (header[3] ?? "").trim();
      current = { number: Number.isFinite(num) ? num : null, lines: rest ? [rest] : [] };
      continue;
    }
    if (!current) {
      if (!line.trim()) continue;
      current = { number: null, lines: [line] };
    } else {
      current.lines.push(line);
    }
  }
  pushCurrent();
  return blocks;
}

function parseBlock(block: RawBlock): { number: number | null; question: ParsedQuestion } {
  const statementLines: string[] = [];
  const options: string[] = [];
  let inOptions = false;

  for (const line of block.lines) {
    const opt = line.match(OPTION_LINE);
    if (opt) {
      inOptions = true;
      options.push((opt[3] ?? "").trim());
      continue;
    }
    if (inOptions) {
      if (line.trim() && options.length > 0) {
        options[options.length - 1] = `${options[options.length - 1]}\n${line.trim()}`;
      }
    } else {
      statementLines.push(line);
    }
  }

  const statement = statementLines.join("\n").trim();
  if (options.length >= 2) {
    return {
      number: block.number,
      question: { type: "objective", statement, options, correct_index: null, answer_key: "" },
    };
  }

  return {
    number: block.number,
    question: {
      type: "subjective",
      statement: block.lines.join("\n").trim(),
      options: [],
      correct_index: null,
      answer_key: "",
    },
  };
}

function letterToIndex(letter: string): number | null {
  const idx = LETTERS.indexOf(letter.trim().toUpperCase());
  return idx >= 0 ? idx : null;
}

function applyAnswerKey(entries: { number: number | null; question: ParsedQuestion }[], rawKey: string) {
  const cleaned = rawKey.replace(/\r\n?/g, "\n").trim();
  if (!cleaned || entries.length === 0) return;

  const byNumber = new Map<number, string>();
  const pairRegex = /(?:quest[aã]o\s+)?(\d+)\s*[.):\-–—]\s*([a-jA-J])(?=\s|$|[,;])/gi;
  for (const m of cleaned.matchAll(pairRegex)) {
    byNumber.set(Number(m[1]), (m[2] ?? "").toUpperCase());
  }

  for (const line of cleaned.split("\n")) {
    const m = line.match(/^\s*(?:quest[aã]o\s+)?(\d+)\s*[.):\-–—]\s+(.+)$/i);
    if (m) {
      const num = Number(m[1]);
      if (!byNumber.has(num)) byNumber.set(num, (m[2] ?? "").trim());
    }
  }

  const assign = (q: ParsedQuestion, val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    if (q.type === "objective") {
      const idx = trimmed.length === 1 ? letterToIndex(trimmed) : null;
      if (idx != null && idx < q.options.length) q.correct_index = idx;
    } else {
      q.answer_key = trimmed;
    }
  };

  if (byNumber.size > 0) {
    entries.forEach((entry, i) => {
      const key = entry.number != null ? byNumber.get(entry.number) : undefined;
      const fallback = byNumber.get(i + 1);
      const val = key ?? fallback;
      if (val != null) assign(entry.question, val);
    });
    return;
  }

  const tokens = cleaned.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length > 0 && tokens.every((t) => /^[a-jA-J]$/.test(t))) {
    tokens.forEach((tok, i) => {
      const entry = entries[i];
      if (entry) assign(entry.question, tok);
    });
    return;
  }

  const lines = cleaned.split("\n").map((l) => l.trim()).filter(Boolean);
  lines.forEach((line, i) => {
    const entry = entries[i];
    if (entry) assign(entry.question, line);
  });
}

export function parseQuestionsFromText(rawText: string, rawAnswerKey = ""): ParsedQuestion[] {
  let mainText = rawText.replace(/\r\n?/g, "\n");
  let answerKeyText = rawAnswerKey.trim();

  if (!answerKeyText) {
    const lines = mainText.split("\n");
    const gabIdx = lines.findIndex((l) => GABARITO_HEADER.test(l));
    if (gabIdx >= 0) {
      const firstMatch = lines[gabIdx]?.match(GABARITO_HEADER);
      const inlineRest = firstMatch?.[1]?.trim() ?? "";
      answerKeyText = [inlineRest, ...lines.slice(gabIdx + 1)].filter(Boolean).join("\n");
      mainText = lines.slice(0, gabIdx).join("\n");
    }
  }

  const entries = splitIntoBlocks(mainText)
    .map(parseBlock)
    .filter((e) => e.question.statement.length > 0);

  applyAnswerKey(entries, answerKeyText);
  return entries.map((e) => e.question);
}