"use client";
import { useEffect, useState } from "react";

/** Replays a saved Savant run: Savant thinks for minutes before it answers,
 * so the app shows the recorded progress instead of waiting on a live call. */
export default function Replay({ latency, tokensIn, tokensOut, timeline }: { latency: number; tokensIn: number; tokensOut: number; timeline?: number[][] }) {
  const speed = Math.max(1, latency / 12); // whole run replays in about 12 seconds
  const [t, setT] = useState(0);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setT((x) => { const n = x + speed / 10; if (n >= latency) { setOn(false); return latency; } return n; }), 100);
    return () => clearInterval(id);
  }, [on, latency, speed]);
  const frac = latency ? t / latency : 0;
  const last = timeline?.filter((p) => p[0] <= t).pop();
  const phase = frac >= 1 ? "Verdicts written" : last && last[2] > 0 ? "Writing verdicts" : "Reading and reasoning";
  return (
    <div className="card">
      <div className="stats">
        <div><b>{tokensIn.toLocaleString()}</b><span className="muted">tokens read in one request</span></div>
        <div><b>{Math.round(t)}s / {Math.round(latency)}s</b><span className="muted">{on || t > 0 ? phase : "recorded run"}</span></div>
        <div><b>{tokensOut.toLocaleString()}</b><span className="muted">tokens out (mostly reasoning)</span></div>
      </div>
      <div className="bar" style={{ margin: "12px 0" }}><div style={{ width: `${frac * 100}%` }} /></div>
      <button onClick={() => { setT(0); setOn(true); }} style={{ font: "inherit", padding: "6px 12px", borderRadius: 6, border: "1px solid var(--rule)", background: "var(--sheet)", cursor: "pointer" }}>
        Replay the run ({Math.round(speed)}x speed)
      </button>
    </div>
  );
}
