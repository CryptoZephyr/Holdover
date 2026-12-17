"use client";
import { useEffect, useRef, useState } from "react";
import { AlertOctagon, Download, KeyRound, Loader2, Play, X } from "lucide-react";
import FindingList from "@/components/FindingList";
import LiveLog, { type LogLine } from "@/components/LiveLog";
import { Tally } from "@/components/Verdict";
import { tally, type Run as Result } from "@/lib/types";

const API = process.env.NEXT_PUBLIC_HOLDOVER_API ?? "http://localhost:8000";
const STAGES: [string, string, string][] = [["code", "Fetch deployed code", "Verified source from Sourcify"], ["docs", "Read the audits", "PDF and HTML to text"], ["savant", "Savant pass 1", "Reads everything in one request, usually under a minute to a few minutes"], ["holdover", "Holdover pass", "Re-checks every FIXED verdict"], ["quotes", "Check quotes", "Every quote matched word for word"]];
const MAX_MB = 20;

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
  const [log, setLog] = useState<LogLine[]>([]);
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
          if (ev === "progress") { setStage(d.stage); setT(d.t); setLog((l) => { const last = l[l.length - 1]; return d.elapsed !== undefined && last && last.elapsed !== undefined && last.stage === d.stage ? [...l.slice(0, -1), d] : [...l, d]; }); }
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
  const chainNum = Number(chain) || 1;

  return (
    <>
      <form onSubmit={run} className="form" aria-busy={running}>
        <fieldset disabled={running}>
          <legend className="meta">1 · Deployed contracts</legend>
          <label>Contract addresses<span className="hint">Verified on Sourcify. Up to 6, one per line.</span>
            <textarea className="mono" rows={3} value={addrs} onChange={(e) => setAddrs(e.target.value)} placeholder="0x50Bd66D59911F5e086Ec87aE43C811e0D059DD11" required spellCheck={false} />
          </label>
          <label>Chain id<span className="hint">1 is Ethereum mainnet.</span>
            <input className="mono short" value={chain} onChange={(e) => setChain(e.target.value)} inputMode="numeric" required />
          </label>
        </fieldset>
        <fieldset disabled={running}>
          <legend className="meta">2 · Audit reports</legend>
          <label>Upload<span className="hint">PDF, HTML or text, up to {MAX_MB} MB each. Scanned PDFs need OCR first.</span>
            <input type="file" multiple accept=".pdf,.html,.htm,.txt,.md,application/pdf,text/html,text/plain" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          </label>
          <label>Links<span className="hint">https only, one per line.</span>
            <textarea className="mono" rows={3} value={links} onChange={(e) => setLinks(e.target.value)} placeholder="https://…/audit.pdf" spellCheck={false} />
          </label>
        </fieldset>
        <fieldset disabled={running}>
          <legend className="meta">3 · Run</legend>
          <label>Pass 1 reasoning effort
            <select value={effort} onChange={(e) => setEffort(e.target.value)}>
              <option value="low">Low, about 5 minutes (most saved runs)</option>
              <option value="high">High, slower, can list more findings</option>
            </select>
          </label>
          <label>Your SubQ API key
            <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} required />
          </label>
          <p className="keynote"><KeyRound aria-hidden size={16} />The key travels with this one run, is used only for its two Savant requests, and is never stored or logged. This field clears when the run ends. A run spends the SubQ tokens it reads, often a few hundred thousand.</p>
        </fieldset>
        <div className="cta-row">
          <button className="btn" type="submit" disabled={running}>{running ? <Loader2 aria-hidden size={18} className="spin" /> : <Play aria-hidden size={18} />}{running ? "Running" : "Run Holdover"}</button>
          {running && <button type="button" className="btn ghost" onClick={() => abort.current?.abort()}><X aria-hidden size={18} />Cancel</button>}
        </div>
      </form>

      {(running || log.length > 0) && (
        <section className="stages" aria-live="polite" aria-label="Progress">
          <div className="stages-h"><span className="meta">Progress</span><span className="num">{t}s</span></div>
          <ol>
            {STAGES.map(([s, label, sub], i) => {
              const st = result || i < idx ? "done" : i === idx && running ? "now" : "todo";
              return (
                <li key={s} className={`stage ${st}`}>
                  <span className="dot" aria-hidden />
                  <span><b>{label}</b><span className="hint">{st === "now" ? (log.filter((l) => l.stage === s).pop()?.message ?? sub) : sub}</span></span>
                  <span className="sr">{st === "done" ? "done" : st === "now" ? "in progress" : "waiting"}</span>
                </li>
              );
            })}
          </ol>
          
        </section>
      )}

      {(running || log.length > 0) && <LiveLog lines={log} running={running} t={t} stage={stage} />}

      {error && <div className="error" role="alert"><AlertOctagon aria-hidden size={20} /><div><b>Run stopped.</b> {error}</div></div>}

      {result && (
        <section className="results">
          <div className="sec-head">
            <span className="meta">Result · {(result.meta.usage?.prompt_tokens ?? 0).toLocaleString()} tokens read</span>
            <h2>Rulings</h2>
          </div>
          <Tally counts={tally(result.findings)} total={result.findings.length} verified={result.meta.verified} />
          <div className="cta-row"><button className="btn ghost" onClick={download}><Download aria-hidden size={18} />Download JSON</button></div>
          <p className="muted">Verdicts are model output. A verified quote proves the text exists in the audit and the deployed code, not that the verdict is right. Open a row for its exhibits.</p>
          <FindingList findings={result.findings} chain={chainNum} />
        </section>
      )}
    </>
  );
}
