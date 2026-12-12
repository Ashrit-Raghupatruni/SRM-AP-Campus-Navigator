import json
from math import pi, cos

CAMPUS_LAT = 16.46408
CAMPUS_LNG = 80.50688
EARTH_RADIUS = 6378137.0

def local_to_lat_lng(x, z):
    mean_lat = (CAMPUS_LAT * pi) / 180.0
    d_lat = (-z) / EARTH_RADIUS * (180.0 / pi)
    d_lng = x / (EARTH_RADIUS * cos(mean_lat)) * (180.0 / pi)
    return round(CAMPUS_LNG + d_lng, 7), round(CAMPUS_LAT + d_lat, 7)

def lat_lng_to_local(lat, lng):
    mean_lat = (CAMPUS_LAT * pi) / 180.0
    d_lat = (lat - CAMPUS_LAT) * (pi / 180.0)
    d_lng = (lng - CAMPUS_LNG) * (pi / 180.0)
    x = EARTH_RADIUS * d_lng * cos(mean_lat)
    y = EARTH_RADIUS * d_lat
    return x, -y

with open("web/public/data/buildings.geojson", "r", encoding="utf-8") as f:
    bldgs = json.load(f)

for b in bldgs.get("features", []):
    if "nab" in b.get("properties", {}).get("name", "").lower():
        coords = b.get("geometry", {}).get("coordinates", [[]])[0]
        print("NAB coordinates:")
        for idx, (lng, lat) in enumerate(coords):
            x, z = lat_lng_to_local(lat, lng)
            print(f"  [{idx}] ({lng}, {lat}) -> local (x={x:.2f}, z={z:.2f})")
