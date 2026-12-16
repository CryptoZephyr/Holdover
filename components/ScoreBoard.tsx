import type { ScoreSet } from "@/lib/data";

const SETS: [string, string, string][] = [
  ["tuned", "Tuned", "4 findings. The holdover pass was designed here, after pass 1 missed K3."],
  ["heldout", "Held-out", "7 findings on Morpho Blue and Permit2, labelled and committed before any run."],
  ["heldout-crossfile", "Held-out, cross-file", "4 Liquity V2 findings whose evidence spans several contracts."],
];
const METHODS: [keyof ScoreSet, string, string][] = [["full", "Holdover", "pass 1 + holdover pass"], ["pass1", "Pass 1 only", "one Savant read"], ["baseline", "Retrieval baseline", "BM25 top-8 chunks, same model"]];

function sum(s: Record<string, ScoreSet>, m: keyof ScoreSet) {
  return SETS.reduce((a, [k]) => ({ c: a.c + (s[k]?.[m]?.correct ?? 0), t: a.t + (s[k]?.[m]?.total ?? 0) }), { c: 0, t: 0 });
}

function Cell({ c, t, accent }: { c: number; t: number; accent?: boolean }) {
  return (
    <div className="score-cell">
      <span className="num">{c}<span className="of">/{t}</span></span>
      <span className="meter" aria-hidden><span className={accent ? "accent" : ""} style={{ width: `${t ? (c / t) * 100 : 0}%` }} /></span>
    </div>
  );
}

export default function ScoreBoard({ r1, r2 }: { r1: Record<string, ScoreSet>; r2: Record<string, ScoreSet> }) {
  return (
    <div className="scoreboard">
      <div className="score-scroll">
        <table className="scores">
          <caption className="sr">Correct verdicts per method, run 1 and run 2</caption>
          <thead>
            <tr><th scope="col">Method</th><th scope="col">Run 1</th><th scope="col">Run 2</th></tr>
          </thead>
          <tbody>
            {METHODS.map(([m, name, sub]) => {
              const a = sum(r1, m), b = sum(r2, m);
              return (
                <tr key={m} className={m === "full" ? "lead" : ""}>
                  <th scope="row"><span className="m-name">{name}</span><span className="meta">{sub}</span></th>
                  <td><Cell c={a.c} t={a.t} accent={m === "full"} /></td>
                  <td><Cell c={b.c} t={b.t} accent={m === "full"} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="sets">
        {SETS.map(([k, name, note]) => (
          <div key={k} className="set">
            <h3>{name}</h3>
            <p className="muted">{note}</p>
            <table className="mini">
              <thead><tr><th scope="col">Method</th><th scope="col">Run 1</th><th scope="col">Run 2</th></tr></thead>
              <tbody>
                {METHODS.map(([m, n]) => (
                  <tr key={m}><th scope="row">{n}</th>
                    <td className="mono">{r1[k]?.[m]?.correct ?? "-"}/{r1[k]?.[m]?.total ?? "-"}</td>
                    <td className="mono">{r2[k]?.[m]?.correct ?? "-"}/{r2[k]?.[m]?.total ?? "-"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}
