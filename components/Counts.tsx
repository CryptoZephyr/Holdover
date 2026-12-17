import { verdictMeta } from "./Verdict";

export default function Counts({ counts }: { counts: Record<string, number> }) {
  return (
    <span className="counts">
      {["STILL LIVE", "CHANGED", "FIXED", "NOT IN DEPLOYED CODE"].map((v) => {
        const m = verdictMeta(v);
        return <span key={v} className={`count ${m.cls}`}><m.Icon aria-hidden size={14} strokeWidth={2.4} /><b>{counts[v] ?? 0}</b> {m.short.toLowerCase()}</span>;
      })}
    </span>
  );
}
