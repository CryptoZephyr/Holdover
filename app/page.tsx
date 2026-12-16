import { ArrowRight } from "lucide-react";
import { Exhibits } from "@/components/Exhibit";
import ScoreBoard from "@/components/ScoreBoard";
import { Stamp, Tally } from "@/components/Verdict";
import { loadCases, loadRun, loadScores, tally } from "@/lib/data";

export default function Home() {
  const cases = loadCases();
  const r1 = loadScores(), r2 = loadScores("-r2");
  const k3 = loadRun("k3-sbold");
  const spot = k3?.findings.find((f) => /CS-SBOLD-001/i.test(f.finding_id + f.title));
  return (
    <>
      <section className="hero wrap">
        <div className="hero-text">
          <p className="meta">Audit findings · deployed code · one request</p>
          <h1>Audited isn&apos;t fixed.</h1>
          <p className="lede">
            Holdover reads every audit of a protocol and the source that is deployed onchain right now, in one SubQ Savant request. Each finding gets a ruling:
            fixed, still live or changed, with the audit sentence and the deployed lines as exhibits. A script checks every quote word for word.
          </p>
          <div className="cta-row">
            <a className="btn" href="/try">Check a protocol <ArrowRight aria-hidden size={18} /></a>
            <a className="btn ghost" href="#protocols">Read the saved runs</a>
          </div>
        </div>
        <aside className="hero-proof" aria-label="Headline result">
          <div className="meta">Correct on 15 hand-checked findings</div>
          <div className="proof-row"><span className="num big">14<span className="of">/15</span></span><span className="num big">15<span className="of">/15</span></span></div>
          <div className="proof-row labels meta"><span>Holdover, run 1</span><span>Holdover, run 2</span></div>
          <div className="proof-sub">Retrieval baseline with the same model: <b className="mono">12/15</b> in both runs.</div>
        </aside>
      </section>

      {spot && (
        <section className="wrap section">
          <div className="sec-head">
            <span className="meta">Exhibit · K3 Capital sBOLD</span>
            <h2>The finding the report marked fixed</h2>
            <p className="muted">
              K3 Capital&apos;s sBOLD vault lost about $3.43M on Nov 18 2026. ChainSecurity had flagged the swap balance check as Critical and marked it
              Code Corrected. The fix added reentrancy guards. Pass 1 accepted that fix. The holdover pass found the flagged check still in the deployed code,
              in both runs. This is not a claim that the audit predicted the hack.
            </p>
          </div>
          <article className="spot">
            <header className="spot-h"><Stamp v={spot.verdict} /><h3>{spot.title}</h3><span className="meta">{spot.audit} · {spot.finding_id} · {spot.severity}</span></header>
            <Exhibits f={spot} />
          </article>
        </section>
      )}

      <section className="wrap section" id="scores">
        <div className="sec-head">
          <span className="meta">Scores</span>
          <h2>Full context against retrieval</h2>
          <p className="muted">Same model, scored against hand-checked labels. Every protocol was run twice with the method frozen. Both runs are shown, and neither is picked as the better one.</p>
        </div>
        <ScoreBoard r1={r1} r2={r2} />
      </section>

      <section className="wrap section" id="protocols">
        <div className="sec-head">
          <span className="meta">Gallery</span>
          <h2>Five protocols, two runs each</h2>
          <p className="muted">Saved runs you can read without a SubQ key. Open a protocol for every finding and its exhibits.</p>
        </div>
        <div className="proto-list">
          {Object.entries(cases).map(([id, c]: [string, any]) => {
            const a = loadRun(id), b = loadRun(`${id}-r2`);
            return (
              <a key={id} href={`/gallery/${id}`} className="proto">
                <div className="proto-h"><h3>{c.name}</h3><span className="meta">{c.role}</span><ArrowRight aria-hidden size={20} className="go" /></div>
                {[a, b].map((r, n) => r && (
                  <div key={n} className="proto-run">
                    <span className="meta">Run {n + 1}</span>
                    <Tally counts={tally(r.findings)} total={r.findings.length} verified={r.meta.verified} />
                  </div>
                ))}
              </a>
            );
          })}
        </div>
      </section>

      <section className="wrap section">
        <div className="sec-head"><span className="meta">Limits</span><h2>Read before you trust it</h2></div>
        <ul className="limits">
          <li>Verdicts are model output. A verified quote proves the text exists in the audit and in the deployed code, not that the verdict is right.</li>
          <li>The labelled set is small: 15 hand-checked findings across 5 protocols, 11 of them held out.</li>
          <li>One run doesn&apos;t always list every finding in a large audit set. Uniswap v4 had 291 findings judged in run 1 and 165 in run 2.</li>
          <li>Holdover doesn&apos;t find audits for you, and it needs contracts verified on Sourcify.</li>
        </ul>
      </section>
    </>
  );
}
