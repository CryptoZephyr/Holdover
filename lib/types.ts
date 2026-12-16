export type Check = { verified: boolean; audit_quote_ok: boolean; code_quote_ok: boolean; address_ok: boolean; lines: number[] | null; resolved_file?: string; audit_match?: string };
export type Finding = {
  audit: string; finding_id: string; title: string; severity?: string; audit_status?: string; verdict: string;
  address: string; file: string; code_quote: string; audit_quote: string; reason: string; check: Check;
  pass1?: { verdict: string }; challenge_unconfirmed?: { verdict: string };
};
export type Run = { meta: Record<string, any>; findings: Finding[] };

export const VERDICTS = ["STILL LIVE", "CHANGED", "NOT IN DEPLOYED CODE", "FIXED"] as const;
export const ORDER: Record<string, number> = { "STILL LIVE": 0, CHANGED: 1, "NOT IN DEPLOYED CODE": 2, FIXED: 3 };

export function tally(fs: Finding[]) {
  const t: Record<string, number> = { "STILL LIVE": 0, CHANGED: 0, "NOT IN DEPLOYED CODE": 0, FIXED: 0 };
  for (const f of fs) t[f.verdict] = (t[f.verdict] ?? 0) + 1;
  return t;
}

/** What the verification gate and the quote check say about one finding, in plain words. */
export function gateNote(f: Finding): { tone: "ok" | "warn" | "bad" | "info"; text: string } {
  if (f.challenge_unconfirmed) return { tone: "info", text: `The holdover pass said ${f.challenge_unconfirmed.verdict}, but its quotes didn't verify, so the gate kept the pass 1 verdict.` };
  if (f.pass1 && f.pass1.verdict !== f.verdict) return { tone: "ok", text: `Pass 1 said ${f.pass1.verdict}. The holdover pass changed it to ${f.verdict}, and its quotes verified.` };
  const c = f.check;
  if (f.verdict === "NOT IN DEPLOYED CODE" && !f.code_quote?.trim())
    return c.audit_quote_ok ? { tone: "warn", text: "Audit quote verified. There is no deployed code to quote, so check this claim by hand." } : { tone: "bad", text: "The audit quote wasn't found. Treat this verdict as unchecked." };
  if (c.verified) return { tone: "ok", text: c.audit_match ? "Both quotes found word for word (the audit text ignoring PDF letter spacing)." : "Both quotes found word for word." };
  const miss = [!c.audit_quote_ok && "audit quote", !c.code_quote_ok && "code quote", !c.address_ok && "contract address"].filter(Boolean).join(" and ");
  return { tone: "bad", text: `Not verified: the ${miss} wasn't found. Treat this verdict as unchecked.` };
}
