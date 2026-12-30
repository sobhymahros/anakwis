/**
 * Reading a measuring device from a photo, on the phone.
 *
 * ML Kit's text recognition runs entirely on the device: the picture is never
 * uploaded anywhere. The recogniser returns blocks of text; this file turns
 * them into the one number the person would have typed.
 *
 * What the devices actually show: a seven-segment display, big digits, and on a
 * blood pressure monitor two numbers with a slash between them. OCR on those
 * displays confuses O/0, l/1, S/5, B/8 and often drops the slash, so the parse
 * repairs the common confusions and then looks at every plausible pair rather
 * than trusting the first line.
 */
import type { ReadingKind } from './data/readings';
import { parseReading } from './data/readings';

export type OcrResult = {
  value: string | null;
  /** every candidate that was considered, best first */
  candidates: string[];
  raw: string[];
  error?: string;
};

let recogniser: any = null;
let unavailable = false;

function module(): any {
  if (recogniser || unavailable) return recogniser;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ml = require('@react-native-ml-kit/text-recognition');
    recogniser = ml.default ?? ml;
  } catch {
    unavailable = true;
    recogniser = null;
  }
  return recogniser;
}

/** O/0, l/1, S/5, B/8, and the punctuation these displays print. */
function repair(text: string): string {
  return text
    .replace(/[OoQ]/g, '0')
    .replace(/[lI|]/g, '1')
    .replace(/[Ss]/g, '5')
    .replace(/[Bb]/g, '8')
    .replace(/[،,؛;:]/g, '/')
    .replace(/[^\d/.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function numbersIn(text: string): string[] {
  return (text.match(/\d{2,3}(?:\.\d)?/g) || []).filter((n) => n.replace('.', '').length >= 2);
}

/** A pair like 120/80, including when OCR split it across lines. */
function pressurePairs(text: string): string[] {
  const out: string[] = [];
  const direct = text.match(/\d{2,3}\s*[/\\]\s*\d{2,3}/g) || [];
  for (const d of direct) {
    const [a, b] = d.match(/\d+/g) || [];
    if (a && b) out.push(`${Number(a)}/${Number(b)}`);
  }
  const nums = numbersIn(text);
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < Math.min(nums.length, i + 3); j++) {
      const a = Number(nums[i]);
      const b = Number(nums[j]);
      if (a >= 70 && a <= 240 && b >= 40 && b <= 140 && b < a) {
        // the two pressure numbers sit next to each other on the display; a
        // number further away is more likely the pulse printed underneath
        out.push(j === i + 1 ? `${a}/${b}` : `${a}/${b}~`);
      }
    }
  }
  return out;
}

function score(kind: ReadingKind, candidate: string): number {
  const parsed = parseReading(kind, candidate);
  if (!parsed.ok) return -1;
  if (kind === 'pressure') {
    const far = candidate.endsWith('~');
    const [s, d] = candidate.replace('~', '').split('/').map(Number);
    return 100 - (Math.abs(s - 120) + Math.abs(d - 80)) + (d < s ? 10 : 0) + (far ? -8 : 6);
  }
  const n = Number(candidate);
  const ideal = kind === 'sugar' ? 95 : kind === 'pulse' ? 78 : 96;
  return 100 - Math.abs(n - ideal);
}

function best(kind: ReadingKind, candidates: string[]): string | null {
  const unique = [...new Set(candidates)];
  const ranked = unique
    .map((c) => ({ c, s: score(kind, c) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s);
  return ranked.length ? ranked[0].c.replace('~', '') : null;
}

/** Runs recognition on a local photo and returns the most likely reading for `kind`. */
export async function readPhoto(kind: ReadingKind, uri: string): Promise<OcrResult> {
  const ml = module();
  if (!ml) return { value: null, candidates: [], raw: [], error: 'ocr_unavailable' };
  try {
    const result = await ml.recognize(uri);
    const blocks: string[] = [];
    for (const block of result?.blocks || []) {
      if (block?.text) blocks.push(block.text);
      for (const line of block?.lines || []) if (line?.text) blocks.push(line.text);
      for (const el of block?.elements || []) if (el?.text) blocks.push(el.text);
    }
    if (!blocks.length && result?.text) blocks.push(result.text);
    const joined = blocks.join('\n');
    const cleaned = repair(joined);
    const candidates = kind === 'pressure' ? pressurePairs(cleaned) : numbersIn(cleaned);
    const value = best(kind, candidates);
    return { value, candidates: [...new Set(candidates)].slice(0, 8), raw: blocks.slice(0, 12) };
  } catch (e: any) {
    return { value: null, candidates: [], raw: [], error: String(e?.message || 'ocr_failed') };
  }
}
