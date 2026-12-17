"use client";
import * as Accordion from "@radix-ui/react-accordion";
import { ArrowRight, ChevronDown, Folder, FolderOpen } from "lucide-react";
import Counts from "./Counts";

export type FolderRun = { n: number; seconds: number; tokens: number; total: number; counts: Record<string, number> };
export type FolderCase = { id: string; name: string; role: string; runs: FolderRun[] };

function summary(c: FolderCase) {
  const r = c.runs[0];
  const k = r.counts;
  return [`${r.total} findings`, `${k["STILL LIVE"] ?? 0} still live`, `${k.CHANGED ?? 0} changed`, `${k.FIXED ?? 0} fixed`, `${c.runs.length} ${c.runs.length === 1 ? "run" : "runs"}`].join(" · ");
}

export default function Folders({ cases }: { cases: FolderCase[] }) {
  return (
    <Accordion.Root type="multiple" className="folders">
      {cases.map((c) => (
        <Accordion.Item key={c.id} value={c.id} className="folder">
          <Accordion.Header asChild>
            <h3 className="folder-h">
              <Accordion.Trigger className="folder-tab">
                <span className="folder-ic" aria-hidden><Folder className="ic-closed" size={22} /><FolderOpen className="ic-open" size={22} /></span>
                <span className="folder-text">
                  <span className="folder-name">{c.name}</span>
                  <span className="muted small">{c.role}</span>
                  {c.runs[0] && <span className="folder-sum mono">{summary(c)}</span>}
                </span>
                <ChevronDown aria-hidden size={20} className="chev" />
              </Accordion.Trigger>
            </h3>
          </Accordion.Header>
          <Accordion.Content className="folder-body">
            <ul className="folder-runs">
              {c.runs.map((r) => (
                <li key={r.n}>
                  <a className="folder-run" href={`/gallery/${c.id}/run/${r.n}`}>
                    <span className="folder-run-h">
                      <span className="mono">Run {r.n}</span>
                      <span className="meta">{r.total} findings · {Math.round(r.seconds)}s · {r.tokens.toLocaleString()} tokens</span>
                      <ArrowRight aria-hidden size={18} />
                    </span>
                    <Counts counts={r.counts} />
                  </a>
                </li>
              ))}
            </ul>
            {c.runs.length > 1 && <a className="folder-compare small" href={`/gallery/${c.id}`}>Compare both runs side by side</a>}
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
