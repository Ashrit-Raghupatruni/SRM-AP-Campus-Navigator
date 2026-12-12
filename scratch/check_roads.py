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

with open("web/public/data/roads.geojson", "r", encoding="utf-8") as f:
    roads = json.load(f)

print("ROADS in roads.geojson:")
for r in roads.get("features", []):
    name = r.get("properties", {}).get("name", "unnamed")
    geom = r.get("geometry", {})
    coords = geom.get("coordinates", [])
    pts_local = []
    for c in coords:
        if isinstance(c[0], list):
            for pt in c:
                pts_local.append(lat_lng_to_local(pt[1], pt[0]))
        else:
            pts_local.append(lat_lng_to_local(c[1], c[0]))
    # check if any point has x > 100
    if any(p[0] > 100 for p in pts_local):
        print(f"Road: {name}, pts: {[(round(p[0], 1), round(p[1], 1)) for p in pts_local[:6]]}")
