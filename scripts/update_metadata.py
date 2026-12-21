#!/usr/bin/env python3
"""Refresh GitHub metadata for the music source collection.

Only the auto-updatable fields are changed:
stars, forks, language, pushedAt, archived, and (when GitHub exposes a
recognized license) license.  Descriptions, tags, notes and category
assignments remain curated by hand.
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = ROOT / "data" / "repos.json"
API_BASE = "https://api.github.com"
TOKEN = os.getenv("GITHUB_TOKEN") or os.getenv("GH_TOKEN") or ""
TZ = timezone(timedelta(hours=8))


def api_get(repo: str) -> dict:
    request = urllib.request.Request(
        f"{API_BASE}/repos/{repo}",
        headers={
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "music-source-collection-updater",
            **({"Authorization": f"Bearer {TOKEN}"} if TOKEN else {}),
        },
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.loads(response.read().decode("utf-8"))


def main() -> int:
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    projects = data.get("projects", [])
    updated = 0
    failed = 0

    for project in projects:
        repo = project.get("repo", "")
        if not repo:
            continue
        try:
            meta = api_get(repo)
        except urllib.error.HTTPError as error:
            failed += 1
            print(f"WARN {repo}: HTTP {error.code}", file=sys.stderr)
            continue
        except Exception as error:  # network error / malformed response
            failed += 1
            print(f"WARN {repo}: {error}", file=sys.stderr)
            continue

        project["stars"] = int(meta.get("stargazers_count") or 0)
        project["forks"] = int(meta.get("forks_count") or 0)
        project["language"] = meta.get("language")
        if meta.get("pushed_at"):
            project["pushedAt"] = meta["pushed_at"]
        project["archived"] = bool(meta.get("archived"))
        license_info = meta.get("license") or {}
        spdx = license_info.get("spdx_id")
        if spdx and spdx != "NOASSERTION":
            project["license"] = spdx
        updated += 1

    if updated == 0:
        print("No repository metadata could be refreshed.", file=sys.stderr)
        return 1

    data.setdefault("meta", {})["updatedAt"] = datetime.now(TZ).date().isoformat()
    serialized = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    old = DATA_FILE.read_text(encoding="utf-8")
    if serialized != old:
        DATA_FILE.write_text(serialized, encoding="utf-8")
        print(f"Updated {updated}/{len(projects)} projects; {failed} failed.")
    else:
        print(f"No changes; {updated}/{len(projects)} projects checked; {failed} failed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
