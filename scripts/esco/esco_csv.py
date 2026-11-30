import json, gzip, glob, csv, os, re
D = "/Users/pedroserra/Documents/Projects/soji-studio/data/esco"
LANGS = ("pt", "en", "es")
strip = lambda s: re.sub(r"<[^>]+>", "", s or "").strip()
def lab(x, k, l):
    v = (x.get(k) or {}).get(l)
    if isinstance(v, dict): return strip(v.get("literal"))
    return strip(v) if isinstance(v, str) else ""
def alts(x, l):
    v = (x.get("alternativeLabel") or {}).get(l) or []
    return " | ".join(sorted({strip(a) for a in v if a}))
def last(u): return (u or "").rsplit("/", 1)[-1]
def rows(t):
    for fn in sorted(glob.glob(f"{D}/raw/{t}-*.json.gz")):
        for x in json.loads(gzip.open(fn).read())["_embedded"]["results"]:
            yield x
occ = {}; rel = set(); skills = {}
for x in rows("occupation"):
    occ[x["uri"]] = x
    for kind in ("hasEssentialSkill", "hasOptionalSkill"):
        for s in x["_links"].get(kind) or []:
            rel.add((x["uri"], s["uri"], "essential" if kind == "hasEssentialSkill" else "optional", last(s.get("skillType"))))
for x in rows("skill"):
    skills[x["uri"]] = x
for l in LANGS:
    with open(f"{D}/occupations_{l}.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["conceptUri", "iscoCode", "preferredLabel", "altLabels", "description"])
        for u, x in sorted(occ.items()):
            w.writerow([u, x.get("code") or "", lab(x, "preferredLabel", l), alts(x, l), lab(x, "description", l)])
    with open(f"{D}/skills_{l}.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["conceptUri", "skillType", "reuseLevel", "preferredLabel", "altLabels", "description"])
        for u, x in sorted(skills.items()):
            st = (x["_links"].get("hasSkillType") or [{}]); rl = (x["_links"].get("hasReuseLevel") or [{}])
            w.writerow([u, last(st[0].get("uri")), last(rl[0].get("uri")), lab(x, "preferredLabel", l), alts(x, l), lab(x, "description", l)])
with open(f"{D}/occupation_skill_relations.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["occupationUri", "skillUri", "relationType", "skillType"])
    for r in sorted(rel): w.writerow(r)
print("occupations", len(occ), "skills", len(skills), "relations", len(rel))
for l in LANGS:
    print(l, "occ labels", sum(1 for x in occ.values() if lab(x, "preferredLabel", l)), "skill labels", sum(1 for x in skills.values() if lab(x, "preferredLabel", l)))
missing = {r[1] for r in rel} - set(skills)
print("relation skills not in skill list", len(missing))
