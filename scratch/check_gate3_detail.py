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

with open("web/public/data/export.geojson", "r", encoding="utf-8") as f:
    osm = json.load(f)

print("Nodes/ways near Gate 3 (x in [170, 220], z in [-60, -10]):")
for feat in osm.get("features", []):
    geom = feat.get("geometry", {})
    props = feat.get("properties", {})
    coords = geom.get("coordinates", [])
    pts = []
    if geom.get("type") == "Point":
        pts = [lat_lng_to_local(coords[1], coords[0])]
    elif geom.get("type") == "LineString":
        pts = [lat_lng_to_local(p[1], p[0]) for p in coords]
    elif geom.get("type") == "Polygon":
        pts = [lat_lng_to_local(p[1], p[0]) for p in coords[0]]
    
    if any(160 <= p[0] <= 230 and -70 <= p[1] <= 10 for p in pts):
        print(f"ID: {feat.get('id')}, props: {props}")
        for p in pts:
            print(f"   (x={p[0]:.2f}, z={p[1]:.2f})")
