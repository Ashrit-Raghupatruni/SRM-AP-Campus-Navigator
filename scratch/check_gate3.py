import json

with open("web/public/data/paths.geojson", "r", encoding="utf-8") as f:
    paths = json.load(f)

print("=== PATHS NEAR GATE 3 (lng > 80.5075, lat around 16.463 - 16.465) ===")
for feat in paths.get("features", []):
    props = feat.get("properties", {})
    geom = feat.get("geometry", {})
    coords = geom.get("coordinates", [])
    # Check if any coordinate is near Gate 3
    near = False
    for pt in coords:
        if isinstance(pt[0], list): # Multiline
            for p in pt:
                if p[0] > 80.5075 and 16.4630 <= p[1] <= 16.4660:
                    near = True
                    break
        else:
            if pt[0] > 80.5075 and 16.4630 <= pt[1] <= 16.4660:
                near = True
                break
    if near:
        print(props.get("name") or props.get("highway") or props.get("id"), props)

with open("web/public/data/grounds.geojson", "r", encoding="utf-8") as f:
    grounds = json.load(f)

print("\n=== GROUNDS NEAR GATE 3 ===")
for feat in grounds.get("features", []):
    props = feat.get("properties", {})
    print(props.get("name") or props.get("landuse") or props.get("leisure"), props)

with open("web/public/data/trees.geojson", "r", encoding="utf-8") as f:
    trees = json.load(f)

print(f"\n=== TOTAL TREES: {len(trees.get('features', []))} ===")
gate3_trees = [
    t for t in trees.get("features", [])
    if t.get("geometry", {}).get("coordinates", [0, 0])[0] > 80.5075 and
       16.4630 <= t.get("geometry", {}).get("coordinates", [0, 0])[1] <= 16.4660
]
print(f"Trees near Gate 3: {len(gate3_trees)}")
