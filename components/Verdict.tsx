import { AlertTriangle, CircleCheck, CircleDashed, CircleDot, ShieldCheck, ShieldAlert } from "lucide-react";

const META: Record<string, { cls: string; Icon: any; short: string }> = {
  "STILL LIVE": { cls: "live", Icon: AlertTriangle, short: "Still live" },
  CHANGED: { cls: "changed", Icon: CircleDot, short: "Changed" },
  FIXED: { cls: "fixed", Icon: CircleCheck, short: "Fixed" },
  "NOT IN DEPLOYED CODE": { cls: "absent", Icon: CircleDashed, short: "Not deployed" },
};

export const verdictMeta = (v: string) => META[v] ?? META["NOT IN DEPLOYED CODE"];

export function Stamp({ v, small, big }: { v: string; small?: boolean; big?: boolean }) {
  const m = verdictMeta(v);
  return (
    <span className={`stamp ${m.cls}${small ? " sm" : ""}${big ? " big" : ""}`}>
      <m.Icon aria-hidden size={small ? 13 : big ? 18 : 15} strokeWidth={2.4} />
      {v}
    </span>
  );
}

export function Seal({ ok, label }: { ok: boolean; label?: string }) {
  return ok ? (
    <span className="seal ok"><ShieldCheck aria-hidden size={14} strokeWidth={2.4} />{label ?? "Verified"}</span>
  ) : (
    <span className="seal bad"><ShieldAlert aria-hidden size={14} strokeWidth={2.4} />{label ?? "Not verified"}</span>
  );
}

export function Tally({ counts, total, verified }: { counts: Record<string, number>; total: number; verified?: number }) {
  return (
    <div className="tally">
      {["STILL LIVE", "CHANGED", "NOT IN DEPLOYED CODE", "FIXED"].map((v) => {
        const m = verdictMeta(v);
        return (
          <div key={v} className={`tally-cell ${m.cls}`}>
            <span className="num">{counts[v] ?? 0}</span>
            <span className="tally-label"><m.Icon aria-hidden size={14} strokeWidth={2.4} />{v}</span>
          </div>
        );
      })}
      <div className="tally-cell total">
        <span className="num">{total}</span>
        <span className="tally-label">findings{verified !== undefined ? `, ${verified} verified` : ""}</span>
      </div>
    </div>
  );
}
