"""Fetch verified deployed source from Sourcify and keep only the files the
compilation target actually imports (bundles can hold stale duplicate copies)."""
import json, os, posixpath, re, sys, urllib.request

API = "https://sourcify.dev/server/v2/contract/{chain}/{addr}?fields=sources,compilation"
IMPORT = re.compile(r'^\s*import\s+(?:[^"\']*?from\s+)?["\']([^"\']+)["\']', re.M)


def fetch(chain, addr):
    with urllib.request.urlopen(API.format(chain=chain, addr=addr), timeout=60) as r:
        return json.load(r)


def resolve(path, importer, remaps, sources):
    if path.startswith("."):
        cand = posixpath.normpath(posixpath.join(posixpath.dirname(importer), path))
        return cand if cand in sources else None
    best = None
    for ctx, pre, tgt in remaps:
        if (not ctx or importer.startswith(ctx)) and path.startswith(pre):
            if best is None or len(pre) > len(best[0]):
                best = (pre, tgt)
    cand = best[1] + path[len(best[0]):] if best else path
    return cand if cand in sources else (path if path in sources else None)


def import_tree(sources, target, remappings):
    remaps = []
    for r in remappings or []:
        ctx, _, rest = r.rpartition(":") if ":" in r else ("", "", r)
        pre, _, tgt = rest.partition("=")
        remaps.append((ctx, pre, tgt))
    seen, todo, missing = [], [target], []
    while todo:
        f = todo.pop()
        if f in seen:
            continue
        seen.append(f)
        for imp in IMPORT.findall(sources[f]):
            r = resolve(imp, f, remaps, sources)
            if r:
                todo.append(r)
            else:
                missing.append((f, imp))
    return sorted(seen), missing


def get(chain, addr):
    d = fetch(chain, addr)
    c = d["compilation"]
    target = c["fullyQualifiedName"].rsplit(":", 1)[0]
    sources = {k: v["content"] for k, v in d["sources"].items()}
    keep, missing = import_tree(sources, target, c["compilerSettings"].get("remappings"))
    return {
        "address": addr, "chain": chain, "contract": c["name"], "target": target,
        "compiler": c["compilerVersion"], "files": {k: sources[k] for k in keep},
        "bundle_files": len(sources), "unresolved_imports": missing,
    }


if __name__ == "__main__":
    out = get(int(sys.argv[1]), sys.argv[2])
    print(out["contract"], out["target"], len(out["files"]), "of", out["bundle_files"], "files; unresolved", len(out["unresolved_imports"]), file=sys.stderr)
    json.dump(out, open(sys.argv[3], "w"), indent=1)
