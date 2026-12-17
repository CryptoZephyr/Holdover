"use client";
import { useEffect, useRef, useState } from "react";

export type LogLine = { stage: string; message: string; t: number; elapsed?: number };
const STAGE: Record<string, string> = { code: "code", docs: "audits", savant: "savant", holdover: "holdover", quotes: "quotes" };
const fmt = (t: number) => (t < 1 ? "<1s" : t < 60 ? `${t}s` : `${Math.floor(t / 60)}m ${String(t % 60).padStart(2, "0")}s`);

/** Run log that follows the run as it happens: new lines appear at the bottom and the panel scrolls with them,
 * unless the reader has scrolled up to read. Repeated "still reasoning" lines update in place. */
export default function LiveLog({ lines, running, t, stage }: { lines: LogLine[]; running: boolean; t: number; stage: string }) {
  const box = useRef<HTMLOListElement>(null);
  const stick = useRef(true);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const el = box.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lines, t, open]);
  const onScroll = () => {
    const el = box.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
  };
  return (
    <section className="livelog" aria-label="Run log">
      <header>
        <span className="ll-title">{running ? <><span className="live-dot" aria-hidden />Live log</> : "Run log"}</span>
        <span className="mono ll-meta">{lines.length} lines · {fmt(t)}</span>
        {!running && <button className="linkbtn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? "Hide" : "Show"}</button>}
      </header>
      {open && (
        <ol ref={box} onScroll={onScroll} role="log" aria-live="off" className="ll-lines">
          {lines.map((l, i) => (
            <li key={i} className={`ll ${i === lines.length - 1 && running ? "new" : ""}`}>
              <span className="ll-t mono">{fmt(l.t)}</span>
              <span className={`ll-s mono s-${l.stage}`}>{STAGE[l.stage] ?? l.stage}</span>
              <span className="ll-m">{l.message}</span>
            </li>
          ))}
          {running && (
            <li className="ll waiting">
              <span className="ll-t mono">{fmt(t)}</span>
              <span className={`ll-s mono s-${stage}`}>{STAGE[stage] ?? "…"}</span>
              <span className="ll-m">{stage === "savant" || stage === "holdover" ? "Waiting on Savant" : "Working"}<span className="dots" aria-hidden><i>.</i><i>.</i><i>.</i></span></span>
            </li>
          )}
        </ol>
      )}
    </section>
  );
}
