#!/usr/bin/env python3
"""Reconcile REVIEW-CHECKLIST.md sections 1, 2 and 6 with the current CSV files.

Existing tick states are preserved by matching the row name/rule label. Sections 3-5
are manual and are not changed. Run from any directory with:
    python3 scripts/build-review-checklist.py
"""
from pathlib import Path
import csv
import re

ROOT = Path(__file__).resolve().parents[1]
CHECKLIST = ROOT / "REVIEW-CHECKLIST.md"
STATUS_START = "<!-- REVIEW-STATUS-START -->"
STATUS_END = "<!-- REVIEW-STATUS-END -->"
HCID_START = "<!-- HCID-REVIEW-START -->"
HCID_END = "<!-- HCID-REVIEW-END -->"


def read_rows(name):
    lines = [line for line in (ROOT / name).read_text(encoding="utf-8-sig").splitlines()
             if not line.startswith("#")]
    return list(csv.DictReader(lines))


def expert_rows(name):
    return [row for row in read_rows(name) if "expert" in (row.get("source") or "").lower()]


def checkbox_lines(section):
    return [(match.group(1), match.group(2).strip()) for match in
            re.finditer(r"^- \[( |/|x|X)\] (.*)$", section, re.MULTILINE)]


def preserved_status(lines, old_label):
    for status, content in lines:
        if old_label in content:
            return status
    return " "


def replace_section(text, number, next_number, body):
    pattern = rf"^## {number}\..*?(?=^## {next_number}\.)"
    replacement = body.rstrip() + "\n\n"
    updated, count = re.subn(pattern, lambda _: replacement, text, count=1,
                             flags=re.MULTILINE | re.DOTALL)
    if count != 1:
        raise RuntimeError(f"Could not replace section {number}")
    return updated


def main():
    text = CHECKLIST.read_text(encoding="utf-8")
    section7 = re.search(r"^## 7\..*?\Z", text, re.MULTILINE | re.DOTALL).group(0).rstrip()
    exposure = expert_rows("exposure_map.csv")
    pathogens = expert_rows("pathogens.csv")
    hcid_rows = read_rows("hcid_risk.csv")
    hcid_expert_count = sum("expert" in (row.get("source") or "").lower() for row in hcid_rows)
    hcid_expert_label = f"{hcid_expert_count} HCID row" + ("s" if hcid_expert_count != 1 else "")

    section1 = re.search(r"^## 1\..*?(?=^## 2\.)", text, re.MULTILINE | re.DOTALL).group(0)
    section2 = re.search(r"^## 2\..*?(?=^## 3\.)", text, re.MULTILINE | re.DOTALL).group(0)
    old1 = checkbox_lines(section1)
    old2 = checkbox_lines(section2)

    lines1 = ["## 1. Rules marked \"Expert\" (exposure_map.csv)", "",
              "Generated from every CSV row whose source contains `Expert`. Status values are preserved when this script is rerun.", ""]
    for row in exposure:
        old_label = f"{row['where']} · {row['exposure']} → {row['pathogen']}"
        if row["note"]:
            old_label += f" – {row['note']}"
        status = preserved_status(old1, old_label)
        except_text = f" · except {row['except']}" if row["except"] else ""
        lines1.append(f"- [{status}] {old_label}{except_text}; source: {row['source']}")
    body1 = "\n".join(lines1) + "\n\n"

    lines2 = ["## 2. Pathogens with \"Expert\" sources (pathogens.csv)", "",
              "Review the fields identified by each source. `Expert (geography)` does not necessarily mean the incubation period is Expert-derived.", ""]
    for row in pathogens:
        old_label = f"{row['name']} – incubation {row['incubation_text']}"
        status = preserved_status(old2, old_label)
        lines2.append(f"- [{status}] {row['id']} · {old_label}; source: {row['source']}")
    body2 = "\n".join(lines2) + "\n\n"

    text = replace_section(text, 1, 2, body1)
    text = replace_section(text, 2, 3, body2)

    # Section 6 is generated because its source revision and review state change over time.
    # Section 7 is manual and is preserved verbatim apart from surrounding blank lines.
    prefix = text.split("## 6. HCID table transcription", 1)[0]
    checked = sorted({row["checked"] for row in hcid_rows})
    checked_text = ", ".join(checked) if checked else "not recorded"
    section6 = f"""## 6. HCID table transcription

{HCID_START}
- [ ] HCID re-review pending: all {len(hcid_rows)} rows in `hcid_risk.csv` were last checked on {checked_text}, against a source labelled as updated 19 Nov 2026. The UKHSA page displayed a last-updated date of 24 Dec 2026 during this audit. Review changed rows and spot-check the full table, especially countries Q–T, because the automated reader shortens long pages. The 24 Dec UKHSA page also highlights a Nipah alert in Telangana; existing area rows cover West Bengal and Kerala but not Telangana. Review the country row, area coverage and source wording before adding or changing geography. Record the reviewer, review date and source revision before changing any `checked` fields.
{HCID_END}
"""
    text = prefix + section6 + "\n" + section7 + "\n"

    # Replace or insert the generated status summary.
    text = re.sub(rf"{re.escape(STATUS_START)}.*?{re.escape(STATUS_END)}\n?", "", text,
                  flags=re.DOTALL)
    unticked = len(re.findall(r"^- \[ \]", text, re.MULTILINE))
    partial = len(re.findall(r"^- \[/\]", text, re.MULTILINE))
    completed = len(re.findall(r"^- \[[xX]\]", text, re.MULTILINE))
    status = f"""{STATUS_START}
**Status reconciled 24 Dec 2026: NOT COMPLETE.** {unticked} unticked checklist items, {partial} partial and {completed} completed. These are checklist items, not a count of unique clinical concepts.

| Area | Current evidence | Governance status |
| --- | --- | --- |
| HCID table | {len(hcid_rows)} rows; checked {checked_text} | Re-review pending against UKHSA's 24 Dec 2026 update |
| Nipah geography | UKHSA highlights Telangana; existing areas cover West Bengal and Kerala | Clinical and geography review pending; no polygon invented |
| Expert-sourced content | {len(pathogens)} pathogen rows, {len(exposure)} exposure rules and {hcid_expert_label} | Row-level review required; sections 1, 2 and 5 |
| Country tags and map outlines | Manual items in sections 3 and 4 | Not signed off |
| Local outbreak list | Local Ebola detail says `>11,000`; ECDC's 23 Dec page reports 13,759 confirmed cases using data to 21 Dec | Source re-check and named clinical review pending; review by 29 Dec does not establish currency |
| Website and metadata | Reconciled 24 Dec 2026 | Administrative update only, not clinical approval |

{STATUS_END}
"""
    anchor = "Tick each item once you have checked it against a source you trust. Generated 23 Nov 2026.\n"
    if anchor not in text:
        raise RuntimeError("Checklist introduction anchor not found")
    text = text.replace(anchor, anchor + "\n" + status, 1)
    text = re.sub(r"\n{3,}", "\n\n", text)
    CHECKLIST.write_text(text, encoding="utf-8")
    print(f"Updated {CHECKLIST.name}: {len(exposure)} Expert exposure rules, "
          f"{len(pathogens)} Expert pathogen rows; {unticked} unticked, "
          f"{partial} partial, {completed} completed checklist items")


if __name__ == "__main__":
    main()
