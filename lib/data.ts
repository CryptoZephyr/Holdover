import fs from "node:fs";
import path from "node:path";
import type { Finding, Run } from "./types";
export * from "./types";

export type ScoreRow = { case: string; finding: string; expected: string; got: string; correct: boolean; verified: boolean };
export type Score = { correct: number; total: number; rows: ScoreRow[] };
export type ScoreSet = { full: Score; pass1: Score; baseline: Score };

const root = path.join(process.cwd(), "data");

const KEEP = ["audit", "finding_id", "title", "severity", "audit_status", "verdict", "address", "file", "code_quote", "audit_quote", "reason"] as const;

/** Only the fields the pages show, so the static pages stay small. */
function slim(f: any): Finding {
  const o: any = {};
  for (const k of KEEP) o[k] = f[k] ?? "";
  const c = f.check ?? {};
  o.check = { verified: !!c.verified, audit_quote_ok: !!c.audit_quote_ok, code_quote_ok: !!c.code_quote_ok, address_ok: !!c.address_ok, lines: c.lines ?? null, resolved_file: c.resolved_file ?? null, audit_match: c.audit_match ?? null };
  if (f.pass1) o.pass1 = { verdict: f.pass1.verdict };
  if (f.challenge_unconfirmed) o.challenge_unconfirmed = { verdict: f.challenge_unconfirmed.verdict };
  return o;
}

export function loadRun(name: string): Run | null {
  const p = path.join(root, "runs", name, "result.json");
  if (!fs.existsSync(p)) return null;
  const r = JSON.parse(fs.readFileSync(p, "utf8"));
  const m = r.meta ?? {};
  return {
    meta: { latency_s: m.latency_s, effort: m.effort, verified: m.verified, prompt_tokens: m.usage?.prompt_tokens ?? 0, completion_tokens: m.usage?.completion_tokens ?? 0, pass2: m.pass2 ? { rechecked: m.pass2.rechecked, confirmed: m.pass2.overturned_confirmed, blocked: m.pass2.overturned_unconfirmed } : null },
    findings: (r.findings ?? []).map(slim),
  };
}

export function loadScores(suffix = ""): Record<string, ScoreSet> {
  const p = path.join(root, `scores${suffix}.json`);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
}

export function loadCases(): Record<string, any> {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), "pipeline", "cases.json"), "utf8"));
}
