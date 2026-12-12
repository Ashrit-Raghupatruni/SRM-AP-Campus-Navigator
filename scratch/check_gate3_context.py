import json
from math import pi, cos

CAMPUS_LAT = 16.46408
CAMPUS_LNG = 80.50688
EARTH_RADIUS = 6378137.0

def lat_lng_to_local(lat, lng):
    d_lat = (lat - CAMPUS_LAT) * (pi / 180.0)
    d_lng = (lng - CAMPUS_LNG) * (pi / 180.0)
    mean_lat = (CAMPUS_LAT * pi) / 180.0
    x = EARTH_RADIUS * d_lng * cos(mean_lat)
    y = EARTH_RADIUS * d_lat
    return x, -y

with open("web/public/data/buildings.geojson", "r", encoding="utf-8") as f:
    bldgs = json.load(f)

print("Buildings near x > 50:")
for b in bldgs.get("features", []):
    name = b.get("properties", {}).get("name", "unnamed")
    coords = b.get("geometry", {}).get("coordinates", [[]])[0]
    avg_lng = sum(p[0] for p in coords) / len(coords)
    avg_lat = sum(p[1] for p in coords) / len(coords)
    x, z = lat_lng_to_local(avg_lat, avg_lng)
    if x > 50:
        print(f"{name}: x={x:.1f}, z={z:.1f}, lat={avg_lat}, lng={avg_lng}")

# Check roads
with open("web/public/data/campus_all.geojson", "r", encoding="utf-8") as f:
    all_osm = json.load(f)

for feat in all_osm.get("features", []):
    props = feat.get("properties", {})
    if "road" in str(props).lower() or "highway" in str(props).lower() or "gate" in str(props).lower():
        geom = feat.get("geometry", {})
        coords = geom.get("coordinates", [])
        if coords and isinstance(coords[0], list):
            # Sample first pt
            pt = coords[0] if not isinstance(coords[0][0], list) else coords[0][0]
            x, z = lat_lng_to_local(pt[1], pt[0])
            if x > 100:
                print(f"OSM item: {props.get('name') or props.get('highway') or props.get('@id')}: x={x:.1f}, z={z:.1f}, props={props}")
