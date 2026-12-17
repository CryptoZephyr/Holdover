import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import FindingList from "@/components/FindingList";
import { Tally } from "@/components/Verdict";
import { loadCases, loadRun, tally } from "@/lib/data";

const runName = (id: string, n: string) => (n === "1" ? id : `${id}-r${n}`);

export function generateStaticParams() {
  return Object.keys(loadCases()).flatMap((id) => ["1", "2"].filter((n) => loadRun(runName(id, n))).map((n) => ({ id, n })));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const c = loadCases()[id];
  return { title: c ? `${c.name}, run ${n} · Holdover` : "Holdover" };
}

export default async function RunPage({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const c = loadCases()[id];
  const r = c ? loadRun(runName(id, n)) : null;
  if (!c || !r) notFound();
  const m = r.meta;
  return (
    <div className="wrap section first">
      <nav className="crumbs meta" aria-label="Breadcrumb"><a href="/gallery">Gallery</a> / <a href={`/gallery/${id}`}>{c.name}</a> / Run {n}</nav>
      <a className="back small" href="/gallery"><ArrowLeft aria-hidden size={16} /> Back to all folders</a>
      <div className="sec-head">
        <span className="meta">{c.role}</span>
        <h1 className="h1-case">{c.name}, run {n}</h1>
      </div>
      <dl className="facts">
        <div><dt className="meta">Time</dt><dd>{Math.round(m.latency_s ?? 0)}s at {m.effort} effort</dd></div>
        <div><dt className="meta">Tokens read</dt><dd>{(m.prompt_tokens ?? 0).toLocaleString()}</dd></div>
        <div><dt className="meta">Contracts</dt><dd>{c.contracts.map((k: any) => <a key={k.address} className="mono addr" href={`https://repo.sourcify.dev/${k.chain ?? 1}/${k.address}`}>{k.address}</a>)}</dd></div>
        <div><dt className="meta">Audit documents</dt><dd>{c.documents.map((d: any) => <a key={d.id} href={d.url}>{d.title}</a>)}</dd></div>
      </dl>
      <Tally counts={tally(r.findings)} total={r.findings.length} verified={m.verified} />
      {m.pass2 && <p className="meta p2">Holdover pass re-checked {m.pass2.rechecked} FIXED verdicts: {m.pass2.confirmed ?? 0} overturned with verified quotes, {m.pass2.blocked ?? 0} blocked by the gate.</p>}
      <FindingList findings={r.findings} />
      <a className="back small" href={`/gallery/${id}`}><ArrowLeft aria-hidden size={16} /> Back to {c.name}</a>
    </div>
  );
}
