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

for b in bldgs.get("features", []):
    if b.get("properties", {}).get("name") == "CV Raman Block":
        coords = b.get("geometry", {}).get("coordinates", [[]])[0]
        print(f"CV Raman Block has {len(coords)} vertices:")
        for idx, (lng, lat) in enumerate(coords):
            x, z = lat_lng_to_local(lat, lng)
            print(f"  [{idx}] ({lng}, {lat}) -> local (x={x:.2f}, z={z:.2f})")
