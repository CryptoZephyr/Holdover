"use client";
import * as Accordion from "@radix-ui/react-accordion";
import { ChevronDown, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { ORDER, VERDICTS, gateNote, tally, type Finding } from "@/lib/types";
import { Exhibits } from "./Exhibit";
import { Seal, Stamp, verdictMeta } from "./Verdict";

export default function FindingList({ findings, chain = 1, openFirst }: { findings: Finding[]; chain?: number; openFirst?: string }) {
  const counts = tally(findings);
  const [show, setShow] = useState<string>(counts["STILL LIVE"] + counts.CHANGED > 0 ? "open" : "all");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return [...findings]
      .map((f, i) => ({ f, key: `${f.audit}-${f.finding_id}-${i}` }))
      .filter(({ f }) => show === "all" || (show === "open" ? f.verdict === "STILL LIVE" || f.verdict === "CHANGED" : f.verdict === show))
      .filter(({ f }) => !s || `${f.finding_id} ${f.title} ${f.audit} ${f.file}`.toLowerCase().includes(s))
      .sort((a, b) => (ORDER[a.f.verdict] ?? 9) - (ORDER[b.f.verdict] ?? 9));
  }, [findings, show, q]);
  const filters: [string, string, number][] = [
    ["open", "Still live + changed", counts["STILL LIVE"] + counts.CHANGED],
    ...VERDICTS.map((v) => [v, verdictMeta(v).short, counts[v]] as [string, string, number]),
    ["all", "All", findings.length],
  ];
  return (
    <div className="findings">
      <div className="filterbar">
        <div className="chips" role="group" aria-label="Show findings">
          {filters.map(([k, label, n]) => (
            <button key={k} className={`chip ${show === k ? "on" : ""}`} aria-pressed={show === k} onClick={() => setShow(k)}>
              {label} <span className="mono">{n}</span>
            </button>
          ))}
        </div>
        <label className="search">
          <Search aria-hidden size={16} />
          <span className="sr">Search findings</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search id, title or file" />
        </label>
      </div>
      {list.length === 0 ? (
        <div className="empty">
          No findings match this filter.{" "}
          <button className="linkbtn" onClick={() => { setShow("all"); setQ(""); }}>Show all {findings.length}</button>
        </div>
      ) : (
        <Accordion.Root type="multiple" className="rows" defaultValue={openFirst ? [openFirst] : []}>
          {list.map(({ f, key }) => {
            const g = gateNote(f);
            return (
              <Accordion.Item key={key} value={key} className={`row ${verdictMeta(f.verdict).cls}`}>
                <Accordion.Header asChild>
                  <h4 className="row-h">
                    <Accordion.Trigger className="row-trigger">
                      <Stamp v={f.verdict} small />
                      <span className="row-main">
                        <span className="row-title">{f.title}</span>
                        <span className="meta">{f.audit} · {f.finding_id}{f.severity ? ` · ${f.severity}` : ""}{f.audit_status ? ` · audit says ${f.audit_status}` : ""}</span>
                      </span>
                      <span className="row-seal">
                        {f.pass1 && f.pass1.verdict !== f.verdict ? <span className="flag">Holdover pass</span> : null}
                        <Seal ok={g.tone === "ok"} label={g.tone === "ok" ? "Verified" : g.tone === "warn" ? "Audit only" : g.tone === "info" ? "Gate kept" : "Unverified"} />
                      </span>
                      <ChevronDown className="chev" aria-hidden size={18} />
                    </Accordion.Trigger>
                  </h4>
                </Accordion.Header>
                <Accordion.Content className="row-body">
                  <Exhibits f={f} chain={chain} />
                </Accordion.Content>
              </Accordion.Item>
            );
          })}
        </Accordion.Root>
      )}
    </div>
  );
}
