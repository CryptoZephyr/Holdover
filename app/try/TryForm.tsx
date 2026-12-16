"use client";
import { useEffect, useRef, useState } from "react";

const API = process.env.NEXT_PUBLIC_HOLDOVER_API ?? "http://localhost:8000";
const STAGES: [string, string][] = [["code", "Fetching deployed code"], ["docs", "Reading audits"], ["savant", "Savant pass 1"], ["holdover", "Holdover pass"], ["quotes", "Checking quotes"]];
const CLS: Record<string, string> = { "STILL LIVE": "v-live", CHANGED: "v-changed", FIXED: "v-fixed" };
const ORDER: Record<string, number> = { "STILL LIVE": 0, CHANGED: 1, "NOT IN DEPLOYED CODE": 2, FIXED: 3 };
const MAX_MB = 20;

type Check = { verified: boolean; audit_quote_ok: boolean; code_quote_ok: boolean; address_ok: boolean; lines: number[] | null; resolved_file?: string; audit_match?: string };
type Finding = { audit: string; finding_id: string; title: string; severity?: string; audit_status?: string; verdict: string; address: string; file: string; code_quote: string; audit_quote: string; reason: string; check: Check; pass1?: { verdict: string }; challenge_unconfirmed?: { verdict: string } };
type Result = { meta: Record<string, any>; findings: Finding[] };

function gate(f: Finding) {
  if (f.challenge_unconfirmed) return { cls: "muted", text: `Holdover pass said ${f.challenge_unconfirmed.verdict}, blocked by the quote gate. Pass 1 stands.` };
  if (f.pass1 && f.verdict !== f.pass1.verdict) return { cls: "ok", text: `Overturned from ${f.pass1.verdict} by the holdover pass, quotes verified.` };
  const c = f.check;
  if (f.verdict === "NOT IN DEPLOYED CODE" && !f.code_quote?.trim())
    return c.audit_quote_ok ? { cls: "muted", text: "Audit quote verified. No deployed code to quote, so check the claim by hand." } : { cls: "bad", text: "✗ audit quote not found. Treat this verdict as unchecked." };
  if (c.verified) return { cls: "ok", text: c.audit_match ? "✓ quotes verified (audit text ignoring PDF spacing)" : "✓ quotes verified" };
  const miss = [!c.audit_quote_ok && "audit quote", !c.code_quote_ok && "code quote", !c.address_ok && "address"].filter(Boolean).join(", ");
  return { cls: "bad", text: `✗ not verified: ${miss} not found. Treat this verdict as unchecked.` };
}

const toB64 = (file: File) => new Promise<string>((ok, bad) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(",")[1] ?? "");
  r.onerror = () => bad(new Error(`Could not read ${file.name}`));
  r.readAsDataURL(file);
});

export default function TryForm() {
  const [key, setKey] = useState("");
  const [chain, setChain] = useState("1");
  const [addrs, setAddrs] = useState("");
  const [links, setLinks] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [effort, setEffort] = useState("low");
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<{ stage: string; message: string; t: number }[]>([]);
  const [stage, setStage] = useState("");
  const [t, setT] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setResult(null); setLog([]); setStage(""); setT(0);
    const big = files.find((f) => f.size > MAX_MB * 1024 * 1024);
    if (big) return setError(`${big.name} is over ${MAX_MB} MB.`);
    setRunning(true);
    const ctl = new AbortController(); abort.current = ctl;
    try {
      const body = {
        key: key.trim(), chain: Number(chain), effort,
        addresses: addrs.split(/[\s,]+/).filter(Boolean),
        links: links.split(/\s+/).filter(Boolean),
        files: await Promise.all(files.map(async (f) => ({ name: f.name, data: await toB64(f) }))),
      };
      const res = await fetch(`${API}/api/run`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `The backend returned HTTP ${res.status}.`);
      }
      const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = ""; let done = false;
      while (!done) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buf += dec.decode(chunk.value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const block = buf.slice(0, i); buf = buf.slice(i + 2);
          const ev = /^event: (.*)$/m.exec(block)?.[1]; const data = /^data: (.*)$/m.exec(block)?.[1];
          if (!ev || !data) continue;
          const d = JSON.parse(data);
          if (ev === "progress") { setStage(d.stage); setT(d.t); setLog((l) => [...l.filter((x) => !(x.stage === d.stage && d.elapsed !== undefined && /\d+s,/.test(x.message))), d]); }
          else if (ev === "tick") { setStage(d.stage); setT(d.t); }
          else if (ev === "result") { setResult(d); done = true; }
          else if (ev === "error") { setError(d.message); done = true; }
        }
      }
      if (!done) throw new Error("The connection closed before the run finished. Render free instances can restart; try again.");
    } catch (err: any) {
      if (err?.name !== "AbortError") setError(err?.message === "Failed to fetch" ? `Could not reach the Holdover backend at ${API}. It may be waking up (about a minute on a free instance); try again.` : String(err?.message ?? err));
    } finally {
      setRunning(false); setKey("");
    }
  }

  function download() {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 1)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "holdover-result.json"; a.click(); URL.revokeObjectURL(url);
  }

  const idx = STAGES.findIndex(([s]) => s === stage);
  const findings = result ? [...result.findings].sort((a, b) => (ORDER[a.verdict] ?? 4) - (ORDER[b.verdict] ?? 4)) : [];
  const count = (v: string) => findings.filter((f) => f.verdict === v).length;

  return (
    <>
      <form onSubmit={run} className="card form">
        <label>Contract addresses <span className="muted">(verified on Sourcify, up to 6, one per line)</span>
          <textarea className="mono" rows={3} value={addrs} onChange={(e) => setAddrs(e.target.value)} placeholder="0x50Bd66D59911F5e086Ec87aE43C811e0D059DD11" required />
        </label>
        <label>Chain id <span className="muted">(1 is Ethereum mainnet)</span>
          <input className="mono" value={chain} onChange={(e) => setChain(e.target.value)} inputMode="numeric" required />
        </label>
        <label>Audit reports, upload <span className="muted">(PDF, HTML or text, up to {MAX_MB} MB each)</span>
          <input type="file" multiple accept=".pdf,.html,.htm,.txt,.md,application/pdf,text/html,text/plain" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
        </label>
        <label>Audit reports, links <span className="muted">(https only, one per line)</span>
          <textarea className="mono" rows={3} value={links} onChange={(e) => setLinks(e.target.value)} placeholder="https://.../audit.pdf" />
        </label>
        <label>Pass 1 reasoning effort
          <select value={effort} onChange={(e) => setEffort(e.target.value)}>
            <option value="low">Low, about 5 minutes (used for most saved runs)</option>
            <option value="high">High, slower, can list more findings</option>
          </select>
        </label>
        <label>Your SubQ API key
          <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} required />
        </label>
        <p className="muted" style={{ margin: 0 }}>
          The key goes to the Holdover backend with this one run and is used only for its two Savant requests. It is not stored or logged, and it is
          removed from any error message. The field clears when the run ends. A run costs the SubQ tokens it reads, often a few hundred thousand.
        </p>
        <div><button className="btn" disabled={running}>{running ? "Running..." : "Run Holdover"}</button>
          {running && <button type="button" className="btn ghost" onClick={() => abort.current?.abort()}>Cancel</button>}</div>
      </form>

      {(running || log.length > 0) && (
        <div className="card" aria-live="polite">
          <div className="stats">
            {STAGES.map(([s, label], i) => (
              <div key={s}><b className={i < idx || result ? "ok" : i === idx && running ? "" : "muted"}>{i < idx || result ? "✓" : i === idx && running ? "●" : "○"}</b><span className="muted">{label}</span></div>
            ))}
            <div><b>{t}s</b><span className="muted">elapsed</span></div>
          </div>
          <div className="bar" style={{ margin: "12px 0" }}><div style={{ width: `${result ? 100 : Math.max(0, idx) * 20 + 10}%` }} /></div>
          <ul className="muted mono" style={{ margin: 0, paddingLeft: 18 }}>{log.map((l, i) => <li key={i}>{l.t}s {l.message}</li>)}</ul>
        </div>
      )}

      {error && <div className="card" role="alert"><b className="bad">Run stopped.</b> {error}</div>}

      {result && (
        <>
          <h2>Results</h2>
          <p>
            {findings.length} findings: <span className="stamp v-live">STILL LIVE</span> {count("STILL LIVE")} · <span className="stamp v-changed">CHANGED</span> {count("CHANGED")} ·{" "}
            <span className="stamp v-fixed">FIXED</span> {count("FIXED")} · <span className="stamp v-absent">NOT IN DEPLOYED CODE</span> {count("NOT IN DEPLOYED CODE")}.
            Quotes verified: {result.meta.verified}/{findings.length}. Tokens read: {(result.meta.usage?.prompt_tokens ?? 0).toLocaleString()}.{" "}
            <button className="btn ghost" onClick={download}>Download JSON</button>
          </p>
          <p className="muted">Verdicts are model output. A verified quote proves the text exists in the audit and the deployed code, not that the verdict is right. Read the evidence.</p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ minWidth: 900, tableLayout: "fixed" }}>
              <colgroup><col style={{ width: "10%" }} /><col style={{ width: "22%" }} /><col style={{ width: "26%" }} /><col style={{ width: "30%" }} /><col style={{ width: "12%" }} /></colgroup>
              <thead><tr><th>Verdict</th><th>Finding</th><th>Audit quote</th><th>Deployed code</th><th>Gate</th></tr></thead>
              <tbody>
                {findings.map((f, i) => {
                  const g = gate(f); const c = f.check;
                  const where = `${c.resolved_file ?? f.file}${c.lines ? `:${c.lines[0]}${c.lines[1] !== c.lines[0] ? `-${c.lines[1]}` : ""}` : ""}`;
                  return (
                    <tr key={i}>
                      <td><span className={`stamp ${CLS[f.verdict] ?? "v-absent"}`}>{f.verdict}</span></td>
                      <td><b>{f.title}</b><div className="muted">{f.audit} {f.finding_id} · {f.severity} · audit says: {f.audit_status}</div><div style={{ marginTop: 4 }}>{f.reason}</div></td>
                      <td><pre>{f.audit_quote}</pre></td>
                      <td><div className="mono">{where}</div>
                        <a className="mono" href={`https://repo.sourcify.dev/${chain}/${f.address}`}>{f.address?.slice(0, 8)}...{f.address?.slice(-4)}</a>{f.code_quote?.trim() && <pre>{f.code_quote}</pre>}</td>
                      <td className={g.cls}>{g.text}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
