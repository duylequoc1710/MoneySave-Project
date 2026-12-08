#!/usr/bin/env python3
"""Đo phiên làm việc và tiến độ tính năng bằng dữ liệu máy, không dựa vào lời tự khai.

  session : đọc transcript Claude Code (~/.claude/projects/...) -> token, ngữ cảnh, cache, compact, thời gian.
  github  : đọc PR đã merge của một repo qua `gh api` -> số tính năng, thời gian hoàn thành, sửa lại.

Ví dụ:
  python3 kit_metrics.py session --project ERP --out docs/metrics/sessions.csv
  python3 kit_metrics.py github --repo owner/name --days 7
Chỉ dùng thư viện chuẩn của Python (và lệnh `gh` cho phần github).
"""
import argparse, csv, glob, json, os, re, statistics, subprocess, sys
from datetime import datetime, timedelta, timezone

IDLE_GAP_MIN = 10          # khoảng nghỉ dài hơn thế không tính vào thời gian làm
CONV_RE = re.compile(r"^\s*(\w+)(\([^)]*\))?!?:")
FIX_TYPES = {"fix", "hotfix", "revert", "bugfix"}
VI_FIX_RE = re.compile(r"^\s*(sửa|vá|fix)\b|^\s*lỗi\b", re.I)


def is_fix_title(title):
    """Theo tiền tố feat:/fix: nếu có; không có thì tiêu đề bắt đầu bằng 'Sửa', 'Vá', 'Lỗi'."""
    m = CONV_RE.match(title)
    if m:
        return m.group(1).lower() in FIX_TYPES
    return bool(VI_FIX_RE.search(title))
# Hệ số quy đổi về "token đầu vào tương đương" theo bảng giá Claude (tỉ lệ ổn định giữa các model):
# cache đọc 0.1, cache ghi 5 phút 1.25, cache ghi 1 giờ 2, đầu ra 5.
W_READ, W_WRITE_5M, W_WRITE_1H, W_OUT = 0.1, 1.25, 2.0, 5.0


def ts(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def default_transcript():
    d = os.path.expanduser("~/.claude/projects/" + re.sub(r"[^A-Za-z0-9]", "-", os.getcwd()))
    files = sorted(glob.glob(d + "/*.jsonl"), key=os.path.getmtime)
    if not files:
        sys.exit(f"Không tìm thấy transcript trong {d}. Truyền --transcript.")
    return files[-1]


def read_jsonl(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            try:
                yield json.loads(line)
            except ValueError:
                pass


def is_human_prompt(d):
    if d.get("type") != "user" or d.get("isMeta") or d.get("isSidechain"):
        return False
    c = (d.get("message") or {}).get("content")
    if isinstance(c, str):
        text = c
    elif isinstance(c, list):
        if any(isinstance(b, dict) and b.get("type") == "tool_result" for b in c):
            return False
        text = " ".join(b.get("text", "") for b in c if isinstance(b, dict))
    else:
        return False
    t = text.lstrip()
    return bool(t) and not t.startswith(("<system-reminder>", "<local-command", "<command-", "<task-notification"))


def usage_rows(path):
    """Một dòng cho mỗi lần gọi API (gộp các khối cùng requestId)."""
    seen = {}
    for d in read_jsonl(path):
        if d.get("type") != "assistant":
            continue
        m = d.get("message") or {}
        u = m.get("usage")
        if not u:
            continue
        rid = d.get("requestId") or m.get("id") or d.get("uuid")
        seen[rid] = (d.get("timestamp"), m.get("model", "?"), u)
    return list(seen.values())


def session(args):
    path = args.transcript or default_transcript()
    main = usage_rows(path)
    subs = []
    for sp in glob.glob(os.path.splitext(path)[0] + "/subagents/*.jsonl"):
        subs += usage_rows(sp)

    stamps, prompts, compacts, branches = [], 0, 0, []
    for d in read_jsonl(path):
        b = d.get("gitBranch")
        if b and b != "HEAD" and b not in branches:
            branches.append(b)
        if d.get("timestamp"):
            stamps.append(ts(d["timestamp"]))
        prompts += is_human_prompt(d)
        if d.get("type") == "system" and d.get("subtype") == "compact_boundary":
            compacts += 1
    stamps.sort()
    active = sum((b - a).total_seconds() for a, b in zip(stamps, stamps[1:])
                 if (b - a) <= timedelta(minutes=IDLE_GAP_MIN))

    def agg(rows):
        t = dict(input=0, cache_write=0, cache_read=0, output=0, weighted=0.0, calls=len(rows))
        for _, _, u in rows:
            cw = u.get("cache_creation_input_tokens", 0) or 0
            cc = u.get("cache_creation") or {}
            cw1h = cc.get("ephemeral_1h_input_tokens", 0) or 0
            cw5m = cw - cw1h
            t["input"] += u.get("input_tokens", 0) or 0
            t["cache_write"] += cw
            t["cache_read"] += u.get("cache_read_input_tokens", 0) or 0
            t["output"] += u.get("output_tokens", 0) or 0
            t["weighted"] += ((u.get("input_tokens", 0) or 0) + cw5m * W_WRITE_5M + cw1h * W_WRITE_1H
                              + (u.get("cache_read_input_tokens", 0) or 0) * W_READ
                              + (u.get("output_tokens", 0) or 0) * W_OUT)
        return t

    ctx = [(u.get("input_tokens", 0) or 0) + (u.get("cache_creation_input_tokens", 0) or 0)
           + (u.get("cache_read_input_tokens", 0) or 0) for _, _, u in sorted(main, key=lambda r: r[0] or "")]
    m, s = agg(main), agg(subs)
    total_in = m["input"] + m["cache_write"] + m["cache_read"]
    models = {}
    for _, mod, _ in main + subs:
        models[mod] = models.get(mod, 0) + 1

    row = {
        "ngay": stamps[0].astimezone().strftime("%Y-%m-%d") if stamps else "",
        "du_an": args.project or "",
        "phien": os.path.basename(path)[:8],
        "nhanh": " ".join(branches),
        "bat_dau": stamps[0].isoformat() if stamps else "",
        "thoi_gian_lam_phut": round(active / 60),
        "tong_thoi_gian_phut": round((stamps[-1] - stamps[0]).total_seconds() / 60) if stamps else 0,
        "luot_nguoi_dung": prompts,
        "lan_goi_model": m["calls"],
        "ngu_canh_khoi_dong_k": round(ctx[0] / 1000) if ctx else 0,
        "ngu_canh_dinh_k": round(max(ctx) / 1000) if ctx else 0,
        "ngu_canh_cuoi_k": round(ctx[-1] / 1000) if ctx else 0,
        "compact": compacts,
        "cache_trung_pct": round(100 * m["cache_read"] / total_in, 1) if total_in else 0,
        "token_vao_k": round(total_in / 1000),
        "token_ra_k": round(m["output"] / 1000),
        "chi_phi_quy_doi_k": round(m["weighted"] / 1000),
        "subagent_goi": s["calls"],
        "subagent_chi_phi_quy_doi_k": round(s["weighted"] / 1000),
        "models": " ".join(f"{k}:{v}" for k, v in sorted(models.items())),
        "ghi_chu": args.note or "",
    }
    if args.out:
        new = not os.path.exists(args.out)
        os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
        with open(args.out, "a", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(row))
            if new:
                w.writeheader()
            w.writerow(row)
    for k, v in row.items():
        print(f"{k}: {v}")
    print(f"Đo: khởi động ~{row['ngu_canh_khoi_dong_k']}k · đỉnh ~{row['ngu_canh_dinh_k']}k · "
          f"compact {compacts} · cache {row['cache_trung_pct']}% · chi phí quy đổi {row['chi_phi_quy_doi_k']}k · "
          f"subagent {s['calls']} lần · làm {row['thoi_gian_lam_phut']} phút")


def gh(path):
    out = subprocess.run(["gh", "api", path], capture_output=True, text=True)
    if out.returncode:
        sys.exit(f"gh api {path} lỗi: {out.stderr.strip()}")
    return json.loads(out.stdout)


def med(xs):
    return round(statistics.median(xs), 1) if xs else "-"


# File sổ sách: PR nào cũng ghi vào, không tính khi xét "sửa lại".
BOOKKEEPING = re.compile(r"(^|/)(SESSIONS?_LOG|NOW|CHANGELOG|KIT_FEEDBACK|LESSONS|METRICS)[^/]*\.md$|^docs/(metrics|archive)/|^\.claude/")


def work_units(repo, since, limit):
    """Đơn vị việc = PR đã merge, cộng merge commit trên nhánh chính không thuộc PR nào (dự án gộp bằng git)."""
    units, page, heads = [], 1, set()
    while True:
        batch = gh(f"repos/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page={page}")
        for p in batch:
            if p.get("merged_at") and ts(p["merged_at"]) >= since:
                heads.add(p["head"]["sha"])
                units.append(dict(id=f"PR #{p['number']}", title=p["title"], merged=ts(p["merged_at"]),
                                  opened=ts(p["created_at"]), branch=p["head"]["ref"],
                                  commits=f"repos/{repo}/pulls/{p['number']}/commits?per_page=100",
                                  files=f"repos/{repo}/pulls/{p['number']}/files?per_page=100"))
        if len(batch) < 100 or ts(batch[-1]["updated_at"]) < since:
            break
        page += 1
    main = gh(f"repos/{repo}")["default_branch"]
    page = 1
    while True:
        cs = gh(f"repos/{repo}/commits?sha={main}&since={since.strftime('%Y-%m-%dT%H:%M:%SZ')}&per_page=100&page={page}")
        for c in cs:
            if len(c["parents"]) == 2 and c["parents"][1]["sha"] not in heads:
                a, b = c["parents"][0]["sha"], c["parents"][1]["sha"]
                msg = c["commit"]["message"].split("\n")[0]
                units.append(dict(id=c["sha"][:7], title=msg, merged=ts(c["commit"]["committer"]["date"]),
                                  opened=None, branch=None, compare=f"repos/{repo}/compare/{a}...{b}"))
        if len(cs) < 100:
            break
        page += 1
    units.sort(key=lambda u: u["merged"])
    return units[-limit:]


def github(args):
    since = datetime.now(timezone.utc) - timedelta(days=args.days)
    units = work_units(args.repo, since, args.limit)
    sess = []
    if args.sessions and os.path.exists(args.sessions):
        with open(args.sessions, encoding="utf-8") as f:
            sess = list(csv.DictReader(f))

    def sessions_of(branch):
        rows = [r for r in sess if branch and branch in (r.get("nhanh") or "").split()]
        if not rows:
            return None
        share = lambda r, k: int(r[k]) / len((r.get("nhanh") or "x").split())
        start = min(ts(r["bat_dau"]) for r in rows if r.get("bat_dau")) if any(r.get("bat_dau") for r in rows) else None
        return dict(n=len(rows), mins=round(sum(share(r, "thoi_gian_lam_phut") for r in rows)),
                    cost=round(sum(share(r, "chi_phi_quy_doi_k") for r in rows)), start=start)

    print(f"## {args.repo}: {len(units)} việc đã gộp trong {args.days} ngày\n")
    print("| Việc | Loại | Commit | File (bỏ sổ sách) | Commit đầu→gộp (giờ) | Phiên | Phút làm | Bắt đầu phiên→gộp (giờ) | Chi phí quy đổi (k) |")
    print("|---|---|---:|---:|---:|---:|---:|---:|---:|")
    cycle, ncommits, fixes, rework, per_feature_cost, per_feature_mins, s2m = [], [], [], [], [], [], []
    for u in units:
        if "compare" in u:
            cmp = gh(u["compare"]); cs = cmp.get("commits", []); fs = cmp.get("files", [])
        else:
            cs = gh(u["commits"]); fs = gh(u["files"])
        u["files_set"] = {f["filename"] for f in fs if not BOOKKEEPING.search(f["filename"])}
        first = min((ts(c["commit"]["author"]["date"]) for c in cs), default=u["opened"] or u["merged"])
        h = (u["merged"] - first).total_seconds() / 3600
        u["is_fix"] = is_fix = is_fix_title(u["title"])
        cycle.append(h); ncommits.append(len(cs)); fixes.append(is_fix)
        u["cells_time"] = h
        sinfo = sessions_of(u["branch"])
        if sinfo:
            per_feature_cost.append(sinfo["cost"]); per_feature_mins.append(sinfo["mins"])
            if sinfo["start"]:
                s2m.append((u["merged"] - sinfo["start"]).total_seconds() / 3600)
        cells = (f"{sinfo['n']} | {sinfo['mins']} | "
                 f"{((u['merged'] - sinfo['start']).total_seconds() / 3600):.1f} | {sinfo['cost']}"
                 if sinfo and sinfo["start"] else "- | - | - | -")
        print(f"| {u['id']} {u['title'][:55]} | {'sửa' if is_fix else 'mới'} | {len(cs)} | {len(u['files_set'])} | {h:.1f} | {cells} |")
    # File "nóng" (hơn 30% số việc đều chạm, ví dụ file phiên bản, file giao diện chung) không dùng để xét làm lại.
    from collections import Counter
    freq = Counter(f for u in units for f in u["files_set"])
    hot = {f for f, c in freq.items() if len(units) >= 5 and c / len(units) > 0.3}
    for u in units:
        code = lambda fs: {f for f in fs - hot if not f.endswith(".md")}
        mine = code(u["files_set"])
        if not u["is_fix"] or not mine:
            continue
        prev = [v for v in units if v is not u and timedelta(0) < u["merged"] - v["merged"] <= timedelta(days=7)
                and mine & code(v["files_set"])]
        if prev:
            rework.append((u["id"], prev[-1]["id"]))
    k = len(units)
    if hot:
        print(f"\n(File chung bỏ qua khi xét làm lại: {', '.join(sorted(hot))})")
    print(f"\n- Việc đã gộp: {k} · mới: {k - sum(fixes)} · sửa lỗi: {sum(fixes)} ({round(100 * sum(fixes) / k) if k else 0}%)")
    print(f"- Commit đầu → gộp, trung vị: {med(cycle)} giờ (chỉ có nghĩa khi dự án commit nhiều lần trong lúc làm)")
    print(f"- Commit mỗi việc, trung vị: {med(ncommits)}")
    print(f"- Sửa lại trong 7 ngày (việc sửa chạm file code của việc gộp trong 7 ngày trước, bỏ file chung và tài liệu): {len(rework)}"
          + (" — " + ", ".join(f"{a}←{b}" for a, b in rework) if rework else ""))
    if per_feature_cost:
        print(f"- Có số phiên: {len(per_feature_cost)} việc · phút làm trung vị {med(per_feature_mins)} · "
              f"bắt đầu phiên → gộp trung vị {med(s2m)} giờ · chi phí quy đổi trung vị {med(per_feature_cost)}k")
    else:
        print("- Chưa có số phiên (docs/metrics/sessions.csv): chưa tính được phút làm và chi phí mỗi việc")


ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
sp = ap.add_subparsers(dest="cmd", required=True)
a = sp.add_parser("session"); a.add_argument("--transcript"); a.add_argument("--project")
a.add_argument("--out"); a.add_argument("--note"); a.set_defaults(fn=session)
b = sp.add_parser("github"); b.add_argument("--repo", required=True); b.add_argument("--days", type=int, default=7)
b.add_argument("--limit", type=int, default=50)
b.add_argument("--sessions", help="CSV từ lệnh session, để tính chi phí mỗi PR"); b.set_defaults(fn=github)
args = ap.parse_args(); args.fn(args)
