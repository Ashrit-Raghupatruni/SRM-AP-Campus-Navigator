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

with open("web/public/data/campus_all.geojson", "r", encoding="utf-8") as f:
    all_osm = json.load(f)

for feat in all_osm.get("features", []):
    fid = feat.get("id", "")
    props = feat.get("properties", {})
    if fid in ["way/1472648746", "way/850492633", "way/1472341033_east", "way/1472651533", "way/1472651534", "way/1472648745"]:
        coords = feat.get("geometry", {}).get("coordinates", [])
        print(f"\nFeature: {fid}, props: {props}")
        if isinstance(coords[0], list):
            for c in coords:
                if isinstance(c[0], list):
                    for pt in c:
                        x, z = lat_lng_to_local(pt[1], pt[0])
                        print(f"  [{pt[0]}, {pt[1]}] -> (x={x:.2f}, z={z:.2f})")
                else:
                    x, z = lat_lng_to_local(c[1], c[0])
                    print(f"  [{c[0]}, {c[1]}] -> (x={x:.2f}, z={z:.2f})")
        else:
            x, z = lat_lng_to_local(coords[1], coords[0])
            print(f"  [{coords[0]}, {coords[1]}] -> (x={x:.2f}, z={z:.2f})")
