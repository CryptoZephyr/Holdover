import Replay from "./Replay";
import { loadCases, loadRun, loadScores, type Finding, type Run } from "@/lib/data";

const CLS: Record<string, string> = { "STILL LIVE": "v-live", CHANGED: "v-changed", FIXED: "v-fixed" };
const ORDER: Record<string, number> = { "STILL LIVE": 0, CHANGED: 1, FIXED: 2 };
const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;

function Stamp({ v }: { v: string }) {
  return <span className={`stamp ${CLS[v] ?? "v-absent"}`}>{v}</span>;
}

function Evidence({ f }: { f: Finding }) {
  const c = f.check;
  const lines = c?.lines ? `lines ${c.lines[0]}-${c.lines[1]}` : "";
  const file = c?.resolved_file ?? f.file;
  return (
    <div className="card">
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <Stamp v={f.verdict} />
        <b>{f.title}</b>
        <span className="muted">{f.audit} {f.finding_id} · {f.severity} · audit says: {f.audit_status}</span>
      </div>
      <p style={{ margin: "8px 0" }}>{f.reason}</p>
      <div className="grid">
        <div>
          <div className="muted">Audit quote <span className={c?.audit_quote_ok ? "ok" : "bad"}>{c?.audit_quote_ok ? ((c as any).audit_match ? "✓ found (ignoring PDF letter spacing)" : "✓ found verbatim") : "✗ not found verbatim"}</span></div>
          <pre>{f.audit_quote}</pre>
        </div>
        <div>
          <div className="muted">
            Deployed code, <a href={`https://repo.sourcify.dev/1/${f.address}`}>{short(f.address)}</a> {file} {lines}{" "}
            <span className={c?.code_quote_ok ? "ok" : "bad"}>{c?.code_quote_ok ? "✓ found verbatim" : "✗ not found verbatim"}</span>
          </div>
          <pre>{f.code_quote}</pre>
        </div>
      </div>
    </div>
  );
}

function RunView({ label, run }: { label: string; run: Run }) {
  const fs = [...run.findings].sort((a, b) => (ORDER[a.verdict] ?? 3) - (ORDER[b.verdict] ?? 3));
  const count = (v: string) => run.findings.filter((f) => f.verdict === v).length;
  const u = run.meta.usage ?? {};
  return (
    <details className="card">
      <summary>
        <b>{label}</b>: {run.findings.length} findings, <Stamp v="STILL LIVE" /> {count("STILL LIVE")} · <Stamp v="CHANGED" /> {count("CHANGED")} · <Stamp v="FIXED" /> {count("FIXED")} ·{" "}
        <Stamp v="NOT IN DEPLOYED CODE" /> {count("NOT IN DEPLOYED CODE")}. Quotes verified {run.meta.verified}/{run.findings.length}, effort {run.meta.effort}.
      </summary>
      <Replay latency={run.meta.latency_s} tokensIn={u.prompt_tokens ?? 0} tokensOut={u.completion_tokens ?? 0} timeline={run.meta.timeline} />
      {fs.filter((f) => f.verdict !== "FIXED").map((f, i) => <Evidence key={i} f={f} />)}
      <details className="card"><summary>Show the {count("FIXED")} FIXED findings</summary>
        {fs.filter((f) => f.verdict === "FIXED").map((f, i) => <Evidence key={i} f={f} />)}
      </details>
    </details>
  );
}

export default function Page() {
  const cases = loadCases();
  const scores = loadScores();
  const runs = Object.keys(cases).map((id) => ({ id, c: cases[id], run: loadRun(id), run2: loadRun(`${id}-r2`) }));
  const k3 = loadRun("k3-sbold");
  const spot = k3?.findings.find((f) => /CS-SBOLD-001/i.test(f.finding_id + f.title));
  return (
    <main>
      <p className="muted mono nav">#BuiltWithSavant · SubQ Savant 1.4 · 4M-token context <a className="btn" href="/try" style={{ textDecoration: "none" }}>Check your protocol</a></p>
      <h1>Holdover. Audited isn&apos;t fixed.</h1>
      <p className="lede">
        Holdover reads every audit of a protocol and the source code actually deployed onchain, in one SubQ Savant request.
        For each audit finding it says FIXED, STILL LIVE or CHANGED, with the audit quote and the deployed lines as evidence.
        Every quote is checked word for word by code before it is shown.
      </p>

      {spot && (
        <>
          <h2>The finding that was marked fixed</h2>
          <p className="muted">
            K3 Capital&apos;s sBOLD vault lost about $3.43M on Nov 18 2026. ChainSecurity had flagged the swap balance check as Critical and the report marks it
            &quot;Code Corrected&quot;. The fix added reentrancy guards. Holdover shows the flagged check itself survived the fix in the deployed code.
            This is not a claim that the audit predicted the hack.
          </p>
          <Evidence f={spot} />
        </>
      )}

      <h2>Full context vs retrieval</h2>
      <p className="muted">
        Same model, scored against hand-checked ground truth. The retrieval baseline sees the BM25 top-8 code chunks per finding.
        The tuned set is where the holdover pass was designed (it was added after pass 1 missed K3). The held-out set was labelled and committed
        before any run on those protocols, with the method frozen.
      </p>
      {(["tuned", "heldout", "heldout-crossfile"] as const).filter((k) => scores[k]).map((k) => {
        const S = scores[k];
        return (
          <div key={k} style={{ overflowX: "auto" }}>
            <h3>{k === "tuned" ? "Tuned set" : k === "heldout" ? "Held-out set" : "Held-out cross-file set (Liquity V2)"}</h3>
            <table>
              <thead><tr><th>Finding</th><th>Expected</th><th>Pass 1</th><th>Pass 1 + holdover pass</th><th>Retrieval baseline</th></tr></thead>
              <tbody>
                {S.full.rows.map((r, i) => (
                  <tr key={r.case + r.finding}>
                    <td className="mono">{r.case} {r.finding}</td><td><Stamp v={r.expected} /></td>
                    <td>{S.pass1.rows[i]?.correct ? "✓" : "✗"} {S.pass1.rows[i]?.got}</td>
                    <td>{r.correct ? "✓" : "✗"} {r.got}</td>
                    <td>{S.baseline.rows[i]?.correct ? "✓" : "✗"} {S.baseline.rows[i]?.got}</td>
                  </tr>
                ))}
                <tr><td colSpan={2}><b>Score</b></td><td><b>{S.pass1.correct}/{S.pass1.total}</b></td><td><b>{S.full.correct}/{S.full.total}</b></td><td><b>{S.baseline.correct}/{S.baseline.total}</b></td></tr>
              </tbody>
            </table>
          </div>
        );
      })}

      <h3>Repeat run</h3>
      <p className="muted">
        Every protocol was run twice with the same frozen method. Scores over all 15 labelled findings: Holdover (pass 1 + holdover pass) 14/15 in run 1
        and 15/15 in run 2, pass 1 alone 13/15 and 14/15, retrieval baseline 12/15 both times. K3 CS-SBOLD-001 came back CHANGED in both runs.
        Details are in the README.
      </p>

      <h2>Gallery</h2>
      <p className="muted">
        Saved runs for the five protocols, so you can read full results without a SubQ key. Each protocol was run twice with the frozen method and both runs are
        shown. Neither is picked as the better one.
      </p>
      <div className="tabs">{runs.map(({ id, c }) => <a key={id} href={`#${id}`}>{c.name}</a>)}</div>

      {runs.map(({ id, c, run, run2 }) => (
        <section key={id} id={id}>
          <h2>{c.name} <span className="muted">({c.role})</span></h2>
          <p className="muted">
            Contracts: {c.contracts.map((k: any) => <a key={k.address} className="mono" href={`https://repo.sourcify.dev/1/${k.address}`} style={{ marginRight: 8 }}>{k.address}</a>)}
            <br />Documents: {c.documents.map((d: any) => <a key={d.id} href={d.url} style={{ marginRight: 8 }}>{d.title}</a>)}
          </p>
          {!run && !run2 && <p className="muted">No saved run yet.</p>}
          {[run, run2].map((r, n) => r && <RunView key={n} label={`Run ${n + 1}`} run={r} />)}
        </section>
      ))}

      <h2>Limits</h2>
      <ul className="muted">
        <li>Verdicts are model output with every quote checked by code. A verified quote proves the text exists, not that the verdict is right. Read the evidence.</li>
        <li>Savant reasons for several minutes per run, so the gallery shows saved runs. To check another protocol, use <a href="/try">Check your protocol</a> with your own SubQ key, or the command-line tool.</li>
        <li>Ground truth covers a small hand-checked set of findings, listed in pipeline/ground_truth.json.</li>
      </ul>
      <p className="muted">MIT licensed. Source code and run logs are in the repository.</p>
    </main>
  );
}
