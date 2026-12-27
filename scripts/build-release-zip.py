#!/usr/bin/env python3
"""Build and verify a deterministic FRT release ZIP without deploying it."""
from pathlib import Path
from datetime import date
import hashlib
import json
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "frt-exposure-tool.zip"
MANIFEST = ROOT / "scripts" / "release-manifest.json"
VERIFICATION = ROOT / "scripts" / "release-verification.json"
PREFIX = "frt-exposure-tool/"

RUNTIME = [
    ".nojekyll", "index.html", "style.css", "config.js", "engine.js", "app.js",
    "countries.csv", "exposures.csv", "pathogens.csv", "exposure_map.csv",
    "alerts.csv", "hcid_risk.csv", "areas.geojson", "countries-iso3.geojson", "version.txt",
]
DOCS = [
    "README.md", "API.md", "GOVERNANCE.md", "REVIEW-CHECKLIST.md",
    "THIRD_PARTY_NOTICES.md", "SECURITY.md", "CITATION.cff",
    "frt-exposure-tool-README.md",
]
# The audit working material had a partner-index.html snapshot, absent from main; do not bundle it.
# scripts/iso3-boundaries.patch is a historical patch and is also deliberately excluded.
SCRIPTS = [
    "scripts/build-boundaries.js", "scripts/build-review-checklist.py",
    "scripts/validate-data.py", "scripts/test-regressions.js", "scripts/test-governance.js",
    "scripts/build-release-zip.py", "scripts/features-match.csv",
    "scripts/regression-results.json", "scripts/governance-results.json",
    "scripts/data-validation.json", "scripts/verification.json",
]
FILES = sorted(RUNTIME + DOCS + SCRIPTS)


def sha256_bytes(content):
    return hashlib.sha256(content).hexdigest()


def main():
    missing = [name for name in FILES if not (ROOT / name).is_file()]
    if missing:
        raise SystemExit("Missing required release files:\n" + "\n".join(missing))
    version = (ROOT / "version.txt").read_text(encoding="utf-8").strip()
    released = date.fromisoformat(version)
    payloads = {name: (ROOT / name).read_bytes() for name in FILES}
    manifest = {
        "release": version,
        "archive_root": PREFIX,
        "hash": "SHA-256",
        "file_count_excluding_manifest": len(FILES),
        "files": {name: {"bytes": len(payloads[name]), "sha256": sha256_bytes(payloads[name])} for name in FILES},
    }
    manifest_bytes = (json.dumps(manifest, indent=2, sort_keys=True) + "\n").encode("utf-8")
    MANIFEST.write_bytes(manifest_bytes)
    payloads["scripts/release-manifest.json"] = manifest_bytes

    temp = OUT.with_suffix(".zip.tmp")
    with zipfile.ZipFile(temp, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name in sorted(payloads):
            info = zipfile.ZipInfo(PREFIX + name, date_time=(released.year, released.month, released.day, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            info.create_system = 3
            archive.writestr(info, payloads[name])
    temp.replace(OUT)

    with zipfile.ZipFile(OUT) as archive:
        bad = archive.testzip()
        if bad is not None:
            raise RuntimeError(f"ZIP CRC failure: {bad}")
        expected = {PREFIX + name for name in payloads}
        actual = set(archive.namelist())
        if actual != expected:
            raise RuntimeError(f"ZIP entries differ: missing={expected-actual}, extra={actual-expected}")
        for name, content in payloads.items():
            if archive.read(PREFIX + name) != content:
                raise RuntimeError(f"ZIP content differs: {name}")
    result = {
        "ok": True,
        "zip": OUT.name,
        "bytes": OUT.stat().st_size,
        "sha256": sha256_bytes(OUT.read_bytes()),
        "entries": len(payloads),
        "crc_test": "passed",
        "content_comparison": "passed",
        "deterministic_timestamp": f"{version}T00:00:00",
    }
    VERIFICATION.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
