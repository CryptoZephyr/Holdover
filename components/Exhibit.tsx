import type { ReactNode } from "react";
import type { Finding } from "@/lib/types";
import { gateNote } from "@/lib/types";
import { Seal } from "./Verdict";

const short = (a: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");

export function CodeLines({ code, start, head }: { code: string; start: number | null; head?: ReactNode }) {
  const raw = code.replace(/\s+$/, "").split("\n");
  // drop the indentation all lines share, so quoted code fits a phone screen
  const pad = Math.min(...raw.filter((l) => l.trim()).map((l) => l.match(/^\s*/)![0].length));
  const lines = raw.map((l) => l.slice(Number.isFinite(pad) ? pad : 0));
  return (
    <figure className="codecard">
      {head && <figcaption>{head}</figcaption>}
      <pre className="code">
        {lines.map((l, i) => (
          <span className="ln" key={i}>
            <span className="gutter" aria-hidden>{start ? start + i : ""}</span>
            <code className={/^\s*(\/\/|\*|\/\*)/.test(l) ? "cm" : undefined}>{l || " "}</code>
          </span>
        ))}
      </pre>
    </figure>
  );
}

export function Exhibits({ f, chain = 1 }: { f: Finding; chain?: number }) {
  const c = f.check;
  const file = c.resolved_file || f.file;
  const lines = c.lines ? (c.lines[0] === c.lines[1] ? `:${c.lines[0]}` : `:${c.lines[0]}-${c.lines[1]}`) : "";
  const g = gateNote(f);
  return (
    <div className="exhibit-wrap">
      <p className="reason">{f.reason}</p>
      <p className={`gate ${g.tone}`}>{g.text}</p>
      <div className="exhibits">
        <section className="exhibit">
          <div className="ex-label">The audit said</div>
          <blockquote>{f.audit_quote || "No quote given."}</blockquote>
          <div className="ex-meta"><span className="mono">{f.audit}</span><Seal ok={c.audit_quote_ok} label={c.audit_quote_ok ? (c.audit_match ? "Found in the audit (PDF spacing ignored)" : "Found in the audit, word for word") : "Not found in the audit"} /></div>
        </section>
        <section className="exhibit">
          <div className="ex-label">The deployed code says</div>
          {f.code_quote?.trim() ? (
            <CodeLines code={f.code_quote} start={c.lines ? c.lines[0] : null} head={<>
              <span className="mono fname">{file ? file.split("/").pop() : "no file"}{lines}</span>
              {f.address && <a className="mono" href={`https://repo.sourcify.dev/${chain}/${f.address}`} title={f.address}>{short(f.address)}</a>}
            </>} />
          ) : <p className="muted nocode">No deployed code to quote: the affected code isn&apos;t in the contracts checked.</p>}
          {f.code_quote?.trim() ? <div className="ex-meta"><span className="mono path">{file}</span><Seal ok={c.code_quote_ok} label={c.code_quote_ok ? "Found in deployed code, word for word" : "Not found in deployed code"} /></div> : null}
        </section>
      </div>
    </div>
  );
}
