import type { Finding } from "@/lib/types";
import { gateNote } from "@/lib/types";
import { Seal } from "./Verdict";

const short = (a: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");

export function CodeLines({ code, start }: { code: string; start: number | null }) {
  const raw = code.replace(/\s+$/, "").split("\n");
  // drop the indentation all lines share, so quoted code fits a phone screen
  const pad = Math.min(...raw.filter((l) => l.trim()).map((l) => l.match(/^\s*/)![0].length));
  const lines = raw.map((l) => l.slice(Number.isFinite(pad) ? pad : 0));
  return (
    <pre className="code" tabIndex={0}>
      {lines.map((l, i) => (
        <span className="ln" key={i}>
          <span className="gutter" aria-hidden>{start ? start + i : ""}</span>
          <span>{l || " "}</span>
        </span>
      ))}
    </pre>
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
          <header>
            <span className="meta">Exhibit A · audit text · {f.audit}</span>
            <Seal ok={c.audit_quote_ok} label={c.audit_quote_ok ? (c.audit_match ? "Found, spacing ignored" : "Found word for word") : "Not found"} />
          </header>
          <blockquote>{f.audit_quote || "No quote given."}</blockquote>
        </section>
        <section className="exhibit">
          <header>
            <span className="meta">Exhibit B · deployed code</span>
            {f.code_quote?.trim() ? <Seal ok={c.code_quote_ok} label={c.code_quote_ok ? "Found word for word" : "Not found"} /> : <span className="meta">nothing to quote</span>}
          </header>
          <div className="fileline mono">
            {file ? `${file}${lines}` : "no file"}{" "}
            {f.address && <a href={`https://repo.sourcify.dev/${chain}/${f.address}`} title={f.address}>{short(f.address)}</a>}
          </div>
          {f.code_quote?.trim() ? <CodeLines code={f.code_quote} start={c.lines ? c.lines[0] : null} /> : null}
        </section>
      </div>
    </div>
  );
}
