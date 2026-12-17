"use client";
import * as Tabs from "@radix-ui/react-tabs";
import { tally, type Run } from "@/lib/types";
import FindingList from "./FindingList";
import { Tally } from "./Verdict";

export default function RunTabs({ runs, id }: { runs: Run[]; id?: string }) {
  return (
    <>
      <div className="runs-compare">
        {runs.map((r, i) => (
          <div key={i} className="run-col">
            <div className="run-h"><span className="meta">Run {i + 1}</span>
              <span className="meta">{Math.round(r.meta.latency_s ?? 0)}s · {(r.meta.prompt_tokens ?? 0).toLocaleString()} tokens read · effort {r.meta.effort}</span></div>
            <Tally counts={tally(r.findings)} total={r.findings.length} verified={r.meta.verified} />
            {id && <a className="small" href={`/gallery/${id}/run/${i + 1}`}>Open run {i + 1} on its own page</a>}
            {r.meta.pass2 && <p className="meta p2">Holdover pass re-checked {r.meta.pass2.rechecked} FIXED verdicts: {r.meta.pass2.confirmed ?? 0} overturned with verified quotes, {r.meta.pass2.blocked ?? 0} blocked by the gate.</p>}
          </div>
        ))}
      </div>
      <Tabs.Root defaultValue="0" className="runtabs">
        <Tabs.List aria-label="Choose a run" className="tablist">
          {runs.map((r, i) => <Tabs.Trigger key={i} value={String(i)} className="tab">Run {i + 1} findings <span className="mono">{r.findings.length}</span></Tabs.Trigger>)}
        </Tabs.List>
        {runs.map((r, i) => <Tabs.Content key={i} value={String(i)}><FindingList findings={r.findings} /></Tabs.Content>)}
      </Tabs.Root>
    </>
  );
}
