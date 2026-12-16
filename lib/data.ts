import fs from "node:fs";
import path from "node:path";

export type Check = { audit_quote_ok: boolean; code_quote_ok: boolean; address_ok: boolean; verified: boolean; lines: [number, number] | null; resolved_file?: string };
export type Finding = {
  audit: string; finding_id: string; title: string; severity?: string; audit_status?: string;
  verdict: string; address: string; file: string; code_quote: string; audit_quote: string; reason: string; check: Check;
};
export type Run = { meta: Record<string, any>; findings: Finding[] };
export type Score = { correct: number; total: number; rows: { finding: string; expected: string; got: string; correct: boolean; verified: boolean }[] };

const root = path.join(process.cwd(), "data");

export function loadRun(name: string): Run | null {
  const p = path.join(root, "runs", name, "result.json");
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
}

export function loadScores(): Record<string, Score> {
  const p = path.join(root, "scores.json");
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
}

export function loadCases(): Record<string, any> {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), "pipeline", "cases.json"), "utf8"));
}
