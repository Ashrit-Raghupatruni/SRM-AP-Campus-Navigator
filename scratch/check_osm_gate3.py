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

print("Export features matching gate 3 or nearby:")
for feat in osm.get("features", []):
    props = feat.get("properties", {})
    pstr = str(props).lower()
    if "gate" in pstr or "security" in pstr or "way/1472648746" in str(feat.get("id")):
        print(feat.get("id"), props)
        print(feat.get("geometry"))
