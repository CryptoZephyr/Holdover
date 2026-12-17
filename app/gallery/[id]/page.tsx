import { notFound } from "next/navigation";
import RunTabs from "@/components/RunTabs";
import { loadCases, loadRun } from "@/lib/data";

export function generateStaticParams() {
  return Object.keys(loadCases()).map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = loadCases()[id];
  return { title: c ? `${c.name} · Holdover` : "Holdover" };
}

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cases = loadCases();
  const c = cases[id];
  if (!c) notFound();
  const runs = [loadRun(id), loadRun(`${id}-r2`)].filter(Boolean) as NonNullable<ReturnType<typeof loadRun>>[];
  return (
    <div className="wrap section first">
      <nav className="crumbs meta" aria-label="Breadcrumb"><a href="/gallery">Gallery</a> / {c.name}</nav>
      <div className="sec-head">
        <span className="meta">{c.role}</span>
        <h1 className="h1-case">{c.name}</h1>
      </div>
      <dl className="facts">
        <div><dt className="meta">Contracts</dt><dd>{c.contracts.map((k: any) => <a key={k.address} className="mono addr" href={`https://repo.sourcify.dev/${k.chain ?? 1}/${k.address}`}>{k.address}</a>)}</dd></div>
        <div><dt className="meta">Audit documents</dt><dd>{c.documents.map((d: any) => <a key={d.id} href={d.url}>{d.title}</a>)}</dd></div>
      </dl>
      <div className="case-nav meta">
        {Object.entries(cases).map(([k, v]: [string, any]) => <a key={k} href={`/gallery/${k}`} aria-current={k === id ? "page" : undefined}>{v.name}</a>)}
      </div>
      {runs.length ? <RunTabs runs={runs} id={id} /> : <div className="empty">No saved run for this protocol yet.</div>}
    </div>
  );
}
