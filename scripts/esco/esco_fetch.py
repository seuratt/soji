import json, sys, time, urllib.request, os, gzip
OUT = "/Users/pedroserra/Documents/Projects/soji-studio/data/esco/raw"
BASE = "https://ec.europa.eu/esco/api/search?type={t}&language=en&limit=100&offset={o}&full=true&selectedVersion=v1.2.1"
UA = {"User-Agent": "soji-esco-import"}
def get(url, tries=5):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                return r.read()
        except Exception as e:
            time.sleep(5 * (i + 1)); err = e
    raise err
for t in ("occupation", "skill"):
    o = 0
    total = None
    while True:
        fn = f"{OUT}/{t}-{o:04d}.json.gz"
        if os.path.exists(fn):
            d = json.loads(gzip.open(fn).read())
        else:
            raw = get(BASE.format(t=t, o=o))
            d = json.loads(raw)
            with gzip.open(fn, "wb") as f: f.write(raw)
            time.sleep(0.7)
        total = d["total"]
        n = len(d["_embedded"]["results"])
        print(t, o, n, total, flush=True)
        if n == 0 or (o + 1) * 100 >= total: break
        o += 1
print("DONE", flush=True)
