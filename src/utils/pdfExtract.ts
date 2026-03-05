import * as pdfjsLib from 'pdfjs-dist';
import type { ConditionTrigger } from '../types';

// Use CDN worker to avoid Vite bundling complexity
pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export interface ParsedCondition {
  number: number;
  description: string;
  reason: string;
  trigger: ConditionTrigger;
}

// ── Text extraction ──────────────────────────────────────────────────────────

export async function extractPdfText(dataUrl: string): Promise<string> {
  // dataUrl is a base64 "data:application/pdf;base64,..." string
  const base64 = dataUrl.split(',')[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const pageTexts: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const pageStr = content.items
      .map((item: unknown) => (item as { str: string }).str)
      .join(' ');
    pageTexts.push(pageStr);
  }
  return pageTexts.join('\n');
}

// ── Condition parsing ────────────────────────────────────────────────────────

function classifyTrigger(text: string): ConditionTrigger {
  const t = text.toLowerCase();
  const preComm = [
    'before commencement', 'prior to commencement', 'before any development commences',
    'before development commences', 'no development shall commence',
    'before the development is commenced', 'before any works commence',
    'prior to the commencement', 'before any part of the development commences',
    'before construction commences',
  ];
  const preOcc = [
    'before occupation', 'prior to occupation', 'before first occupation',
    'before the development is occupied', 'prior to first occupation',
    'before any part of the development is occupied', 'before any unit is occupied',
    'prior to the first occupation',
  ];
  const ongoing = [
    'retained', 'maintained in perpetuity', 'throughout the lifetime',
    'at all times', 'permanently maintained', 'shall remain',
    'throughout the development', 'shall be kept',
  ];
  if (preComm.some(kw => t.includes(kw))) return 'pre-commencement';
  if (preOcc.some(kw => t.includes(kw))) return 'pre-occupation';
  if (ongoing.some(kw => t.includes(kw))) return 'ongoing';
  return 'implementation';
}

function buildCondition(num: number, rawLines: string[]): ParsedCondition {
  const full = rawLines.join(' ').replace(/\s+/g, ' ').trim();
  // Split at "Reason:" — everything after is the reason, not the condition
  const reasonMatch = full.match(/\bReason\s*:/i);
  const cutAt = reasonMatch ? full.indexOf(reasonMatch[0]) : -1;
  const description = (cutAt >= 0 ? full.slice(0, cutAt) : full).trim();
  const reason = (cutAt >= 0 ? full.slice(cutAt + reasonMatch![0].length) : '').trim();
  return { number: num, description, reason, trigger: classifyTrigger(description) };
}

export function parseConditionsFromText(rawText: string): ParsedCondition[] {
  // Normalise line endings and split
  const lines = rawText
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(l => l.trim());

  // Find the "CONDITIONS" header — look for a line that is exactly / mostly that
  const headerRe = /^(planning\s+)?conditions\s*$/i;
  const scheduleRe = /^schedule\s+of\s+conditions\s*$/i;
  const headerIdx = lines.findIndex(l => headerRe.test(l) || scheduleRe.test(l));
  const startIdx = headerIdx >= 0 ? headerIdx + 1 : 0;

  // Stop parsing at informatives / appendices
  const stopRe = /^(informative|informatives|notes?\s+to\s+(the\s+)?applicant|appendix|schedule\s+[2-9]|annex)/i;

  const conditions: ParsedCondition[] = [];
  let currentNum: number | null = null;
  let currentLines: string[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    if (stopRe.test(line)) break;

    // Match a new condition number: "1." "1)" "(1)" or "Condition 1"
    const numMatch =
      line.match(/^(\d{1,2})[.)]\s+(.+)/) ||
      line.match(/^\((\d{1,2})\)\s+(.+)/) ||
      line.match(/^condition\s+(\d{1,2})\s*[:.]?\s*(.*)/i);

    if (numMatch) {
      if (currentNum !== null && currentLines.length > 0) {
        conditions.push(buildCondition(currentNum, currentLines));
      }
      currentNum = parseInt(numMatch[1]);
      currentLines = numMatch[2] ? [numMatch[2]] : [];
    } else if (currentNum !== null && line.length > 0) {
      currentLines.push(line);
    }
  }

  if (currentNum !== null && currentLines.length > 0) {
    conditions.push(buildCondition(currentNum, currentLines));
  }

  // Filter out anything that looks like it's not a real condition
  // (too short, or just a number label artifact)
  return conditions.filter(c => c.description.length > 20);
}

// ── Main entry point ─────────────────────────────────────────────────────────

export async function extractConditionsFromPdf(dataUrl: string): Promise<ParsedCondition[]> {
  const text = await extractPdfText(dataUrl);
  const conditions = parseConditionsFromText(text);
  if (conditions.length === 0) {
    throw new Error(
      'No planning conditions found in this document. Make sure it is a decision notice or planning permission containing a numbered conditions schedule.'
    );
  }
  return conditions;
}
