import type { FolderCase } from "@/components/Folders";
import { loadCases, loadRun, tally } from "./data";

export function folderCases(): FolderCase[] {
  return Object.entries(loadCases()).map(([id, c]: [string, any]) => ({
    id, name: c.name, role: c.role,
    runs: [loadRun(id), loadRun(`${id}-r2`)].flatMap((r, i) => r ? [{ n: i + 1, seconds: r.meta.latency_s ?? 0, tokens: r.meta.prompt_tokens ?? 0, total: r.findings.length, counts: tally(r.findings) }] : []),
  }));
}
