import { ArrowRight } from "lucide-react";
import { Exhibits } from "@/components/Exhibit";
import ScoreBoard from "@/components/ScoreBoard";
import { Stamp, verdictMeta } from "@/components/Verdict";
import { loadCases, loadRun, loadScores, tally } from "@/lib/data";

function Counts({ counts }: { counts: Record<string, number> }) {
  return (
    <span className="counts">
      {["STILL LIVE", "CHANGED", "FIXED", "NOT IN DEPLOYED CODE"].map((v) => {
        const m = verdictMeta(v);
        return <span key={v} className={`count ${m.cls}`}><m.Icon aria-hidden size={14} strokeWidth={2.4} /><b>{counts[v] ?? 0}</b> {m.short.toLowerCase()}</span>;
      })}
    </span>
  );
}

export default function Home() {
  const cases = loadCases();
  const r1 = loadScores(), r2 = loadScores("-r2");
  const k3 = loadRun("k3-sbold");
  const spot = k3?.findings.find((f) => /CS-SBOLD-001/i.test(f.finding_id + f.title));
  return (
    <>
      <section className="hero wrap">
        <h1>Audited isn&apos;t <em>fixed.</em></h1>
        <p className="lede">
          Every finding in every audit, checked against the code deployed onchain right now. Each ruling comes with the auditor&apos;s sentence and the live
          lines that prove it, and a script checks both quotes word for word.
        </p>
        <div className="cta-row">
          <a className="btn" href="/try">Check a protocol <ArrowRight aria-hidden size={18} /></a>
          <a className="btn ghost" href="#protocols">Read the saved runs</a>
        </div>
        <dl className="stats">
          <div><dt>Holdover, run 2</dt><dd>15/15</dd></div>
          <div><dt>Holdover, run 1</dt><dd>14/15</dd></div>
          <div><dt>Search-based baseline</dt><dd>12/15</dd></div>
        </dl>
        <p className="muted small">Correct rulings on 15 hand-checked findings across 5 protocols. <a href="#scores">How it was scored</a></p>
      </section>

      {spot && (
        <section className="wrap section">
          <article className="doc">
            <Stamp v={spot.verdict} big />
            <p className="kicker">K3 Capital sBOLD · exploited Nov 18 2026 · about $3.43M lost</p>
            <h2 className="doc-h">The report said <span className="hl">&ldquo;Code Corrected.&rdquo;</span> The check it flagged never changed.</h2>
            <p className="doc-intro">
              ChainSecurity flagged the vault&apos;s swap balance check as Critical. The fix added reentrancy guards and left the check in place. Holdover&apos;s
              first pass accepted the fix. The holdover pass caught it, in both runs. This isn&apos;t a claim that the audit predicted the hack.
            </p>
            <Exhibits f={spot} />
          </article>
        </section>
      )}

      <section className="wrap section">
        <h2>How a ruling is made</h2>
        <ol className="steps">
          <li><b>Read everything at once.</b> Every audit and every deployed source file go to SubQ Savant in one request, up to 4M tokens, so it can show that weak code is gone, not only that similar code exists.</li>
          <li><b>Doubt every &ldquo;fixed&rdquo;.</b> A second pass re-checks each FIXED ruling against every mechanism the auditor named, because fixes often block one attack and keep the weak check.</li>
          <li><b>Check the quotes.</b> A script finds each audit sentence and each code line word for word, with real line numbers. A ruling that changes on the second pass only stands if its quotes check out.</li>
        </ol>
      </section>

      <section className="wrap section" id="scores">
        <h2>Scored against hand-checked findings</h2>
        <p className="muted measure">Same model, same findings. The baseline sees only the 8 code chunks a search ranks highest for each finding. Every protocol was run twice with the method frozen, and both runs are shown.</p>
        <ScoreBoard r1={r1} r2={r2} />
        <p className="muted measure small">Plainly: the K3 case is the clear win for full context. On the held-out findings the baseline matched Holdover in run 2 and beat it in run 1. The tuned set is where the second pass was designed.</p>
      </section>

      <section className="wrap section" id="protocols">
        <h2>Five protocols, two runs each</h2>
        <p className="muted measure">Saved runs you can read without a key. Open one for every finding and its evidence.</p>
        <ul className="protos">
          {Object.entries(cases).map(([id, c]: [string, any]) => {
            const runs = [loadRun(id), loadRun(`${id}-r2`)];
            return (
              <li key={id}>
                <a href={`/gallery/${id}`} className="proto">
                  <span className="proto-name">{c.name}<ArrowRight aria-hidden size={20} /></span>
                  <span className="muted small">{c.role}</span>
                  {runs.map((r, n) => r && (
                    <span key={n} className="proto-run"><span className="mono small">Run {n + 1}</span><Counts counts={tally(r.findings)} /></span>
                  ))}
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="wrap section">
        <h2>Read before you trust it</h2>
        <ul className="limits">
          <li>Rulings are model output. A verified quote proves the text exists, not that the ruling is right.</li>
          <li>The labelled set is small: 15 findings, 11 of them held out.</li>
          <li>Runs vary. Uniswap v4 had 291 findings judged in run 1 and 165 in run 2.</li>
          <li>You bring the audits, and contracts must be verified on Sourcify.</li>
        </ul>
      </section>
    </>
  );
}
