#!/usr/bin/env python3
"""Validate FRT runtime files and cross-references using only the standard library."""
from pathlib import Path
import csv
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "scripts" / "data-validation.json"
CSV_FILES = ["countries.csv", "exposures.csv", "pathogens.csv", "exposure_map.csv", "alerts.csv", "hcid_risk.csv"]
REQUIRED = CSV_FILES + ["areas.geojson", "countries-iso3.geojson", "version.txt", "index.html", "style.css", "config.js", "engine.js", "app.js"]


def read_csv(name):
    lines = [line for line in (ROOT / name).read_text(encoding="utf-8-sig").splitlines()
             if not line.startswith("#")]
    return list(csv.DictReader(lines))


def items(value):
    return [part.strip() for part in str(value or "").split(";") if part.strip()]


def main():
    errors, warnings = [], []
    missing = [name for name in REQUIRED if not (ROOT / name).is_file()]
    if missing:
        result = {"ok": False, "errors": [f"Missing required file: {name}" for name in missing], "warnings": []}
        OUT.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(result, indent=2))
        return 1

    data = {name: read_csv(name) for name in CSV_FILES}
    countries = data["countries.csv"]
    exposures = data["exposures.csv"]
    pathogens = data["pathogens.csv"]
    rules = data["exposure_map.csv"]
    alerts = data["alerts.csv"]
    hcid = data["hcid_risk.csv"]

    for name, rows, key in [("countries.csv", countries, "iso3"), ("exposures.csv", exposures, "id"), ("pathogens.csv", pathogens, "id")]:
        values = [row[key] for row in rows]
        duplicates = sorted({value for value in values if values.count(value) > 1})
        if duplicates:
            errors.append(f"{name}: duplicate {key}: {duplicates}")
        if any(not value for value in values):
            errors.append(f"{name}: blank {key}")

    by_iso = {row["iso3"]: row for row in countries}
    exposure_ids = {row["id"] for row in exposures}
    pathogen_ids = {row["id"] for row in pathogens}
    known = {"global"}
    for row in countries:
        known.add(row["iso3"].lower())
        known.add((row["region"] or "").lower())
        known.add((row["subregion"] or "").lower())
        known.update(tag.lower() for tag in items(row["tags"]) + items(row["area_tags"]))
    known.discard("")

    for index, row in enumerate(rules, 1):
        for token in items(row["where"]) + items(row["except"]):
            if token.lower() not in known:
                errors.append(f"exposure_map.csv row {index}: unknown place/tag {token}")
        if row["exposure"] not in exposure_ids:
            errors.append(f"exposure_map.csv row {index}: unknown exposure {row['exposure']}")
        if row["pathogen"] not in pathogen_ids:
            errors.append(f"exposure_map.csv row {index}: unknown pathogen {row['pathogen']}")

    areas_geo = json.loads((ROOT / "areas.geojson").read_text(encoding="utf-8"))
    area_features = areas_geo.get("features", [])
    area_ids = []
    for index, feature in enumerate(area_features, 1):
        props = feature.get("properties") or {}
        geom = feature.get("geometry") or {}
        area_id = props.get("id", "")
        area_ids.append(area_id)
        if not area_id:
            errors.append(f"areas.geojson feature {index}: missing properties.id")
        if geom.get("type") not in ("Polygon", "MultiPolygon"):
            errors.append(f"areas.geojson feature {index} ({area_id}): unsupported geometry {geom.get('type')}")
    if len(area_ids) != len(set(area_ids)):
        errors.append("areas.geojson: duplicate area ids")
    area_id_set = set(area_ids)

    for index, row in enumerate(hcid, 1):
        if row["country"] not in by_iso:
            errors.append(f"hcid_risk.csv row {index}: unknown country {row['country']}")
        if row["hcid"] not in pathogen_ids:
            errors.append(f"hcid_risk.csv row {index}: unknown pathogen {row['hcid']}")
        if row["area"] and row["area"] not in area_id_set:
            errors.append(f"hcid_risk.csv row {index}: unknown area {row['area']}")

    for index, row in enumerate(alerts, 1):
        if row["pathogen"] and row["pathogen"] not in pathogen_ids:
            errors.append(f"alerts.csv row {index}: unknown pathogen {row['pathogen']}")
        for token in items(row["where"]):
            if token.lower() not in known:
                errors.append(f"alerts.csv row {index}: unknown place/tag {token}")

    boundaries = json.loads((ROOT / "countries-iso3.geojson").read_text(encoding="utf-8"))
    boundary_features = boundaries.get("features", [])
    boundary_iso = []
    for index, feature in enumerate(boundary_features, 1):
        props = feature.get("properties") or {}
        iso3 = props.get("iso3", "")
        boundary_iso.append(iso3)
        if not iso3:
            errors.append(f"countries-iso3.geojson feature {index}: missing properties.iso3")
        elif iso3 not in by_iso:
            errors.append(f"countries-iso3.geojson feature {index}: ISO3 absent from countries.csv: {iso3}")
        if (feature.get("geometry") or {}).get("type") not in ("Polygon", "MultiPolygon"):
            errors.append(f"countries-iso3.geojson feature {index} ({iso3}): unsupported geometry")
    covered = set(boundary_iso)
    no_boundary = sorted(set(by_iso) - covered)
    if no_boundary:
        warnings.append("Countries without an ISO3 boundary polygon: " + ", ".join(no_boundary))

    version = (ROOT / "version.txt").read_text(encoding="utf-8").strip()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", version):
        errors.append(f"version.txt: expected YYYY-MM-DD, got {version!r}")

    expert = {
        "pathogens.csv": sum("expert" in (row.get("source") or "").lower() for row in pathogens),
        "exposure_map.csv": sum("expert" in (row.get("source") or "").lower() for row in rules),
        "hcid_risk.csv": sum("expert" in (row.get("source") or "").lower() for row in hcid),
    }
    result = {
        "ok": not errors,
        "version": version,
        "counts": {
            "countries": len(countries), "exposures": len(exposures), "pathogens": len(pathogens),
            "exposure_rules": len(rules), "alerts": len(alerts), "hcid_rows": len(hcid),
            "area_features": len(area_features), "boundary_features": len(boundary_features),
            "distinct_boundary_iso3": len(covered),
        },
        "expert_rows": expert,
        "hcid_checked_dates": sorted({row["checked"] for row in hcid}),
        "countries_without_boundary": no_boundary,
        "errors": errors,
        "warnings": warnings,
    }
    OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())
