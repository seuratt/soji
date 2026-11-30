"""
Build the compact ESCO dataset shipped with the App (APP-550) from the raw ESCO v1.2.1 CSVs.

Input  (not in git):  data/esco/{occupations,skills}_{pt,en,es}.csv, data/esco/occupation_skill_relations.csv
Output (in git):      data/esco-derived/esco.json.gz

Run from the repo root:  python3 -I scripts/esco/derive.py [path/to/data/esco]

ESCO is published by the European Commission under CC BY 4.0. Attribution shown in the App:
"Este serviço utiliza a classificação ESCO da Comissão Europeia."

Format (arrays, to keep the file small):
{
  "version": "v1.2.1",
  "occupations": [[uuid, isco, pt, en, es, alt], ...],
  "skills":      [[uuid, kind, pt, en, es, alt], ...],     # kind: "s" skill/competence, "k" knowledge
  "rel":         {occupationIndex: [[essentialSkillIdx...], [optionalSkillIdx...]]}
}
`alt` = up to 6 alternative labels per language joined with " | " (search only).
"""
import csv
import gzip
import json
import os
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join("data", "esco")
OUT = os.path.join("data", "esco-derived", "esco.json.gz")
LANGS = ("pt", "en", "es")
MAX_ALT = 6


def uuid(uri: str) -> str:
    return uri.rstrip("/").rsplit("/", 1)[-1]


def read(kind: str):
    rows = {}
    for lang in LANGS:
        with open(os.path.join(SRC, f"{kind}_{lang}.csv"), encoding="utf-8") as f:
            for r in csv.DictReader(f):
                rows.setdefault(r["conceptUri"], {})[lang] = r
    return rows


def alts(by_lang) -> str:
    seen, out = set(), []
    for lang in LANGS:
        r = by_lang.get(lang)
        if not r or not r["altLabels"]:
            continue
        for a in r["altLabels"].split(" | ")[:MAX_ALT]:
            a = a.strip()
            k = a.lower()
            if a and k not in seen:
                seen.add(k)
                out.append(a)
    return " | ".join(out)


def label(by_lang, lang) -> str:
    r = by_lang.get(lang) or by_lang.get("en") or next(iter(by_lang.values()))
    return r["preferredLabel"].strip()


occ = read("occupations")
sk = read("skills")

occupations, occ_idx = [], {}
for uri, by in sorted(occ.items(), key=lambda kv: label(kv[1], "en").lower()):
    occ_idx[uri] = len(occupations)
    occupations.append([uuid(uri), (by.get("en") or {}).get("iscoCode", ""), label(by, "pt"), label(by, "en"), label(by, "es"), alts(by)])

skills, sk_idx = [], {}
for uri, by in sorted(sk.items(), key=lambda kv: label(kv[1], "en").lower()):
    t = (by.get("en") or {}).get("skillType", "")
    sk_idx[uri] = len(skills)
    skills.append([uuid(uri), "k" if t == "knowledge" else "s", label(by, "pt"), label(by, "en"), label(by, "es"), alts(by)])

rel = {}
with open(os.path.join(SRC, "occupation_skill_relations.csv"), encoding="utf-8") as f:
    for r in csv.DictReader(f):
        o, s = occ_idx.get(r["occupationUri"]), sk_idx.get(r["skillUri"])
        if o is None or s is None:
            continue
        slot = rel.setdefault(str(o), [[], []])
        slot[0 if r["relationType"] == "essential" else 1].append(s)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
data = {"version": "v1.2.1", "occupations": occupations, "skills": skills, "rel": rel}
raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
with gzip.open(OUT, "wb", compresslevel=9) as f:
    f.write(raw)
print(f"occupations={len(occupations)} skills={len(skills)} rel={len(rel)} raw={len(raw)//1024}KB gz={os.path.getsize(OUT)//1024}KB")
