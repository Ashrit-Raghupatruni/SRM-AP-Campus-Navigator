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

def check_file(filename):
    print(f"\n--- {filename} ---")
    with open(filename, "r", encoding="utf-8") as f:
        data = json.load(f)
    for feat in data.get("features", []):
        props = feat.get("properties", {})
        geom = feat.get("geometry", {})
        coords = geom.get("coordinates", [])
        pts = []
        if geom.get("type") == "LineString":
            pts = [lat_lng_to_local(p[1], p[0]) for p in coords]
        elif geom.get("type") == "Polygon":
            pts = [lat_lng_to_local(p[1], p[0]) for p in coords[0]]
        elif geom.get("type") == "MultiLineString":
            for line in coords:
                pts.extend([lat_lng_to_local(p[1], p[0]) for p in line])
        
        # Check if inside ROI: x in [120, 250], z in [-100, 20]
        if any(120 <= p[0] <= 260 and -100 <= p[1] <= 50 for p in pts):
            print(f"Feature: {props.get('name') or props.get('@id') or props.get('id')}, type={props.get('highway') or props.get('building') or props.get('landuse') or props.get('leisure')}")
            for p in pts[:8]:
                print(f"    (x={p[0]:.1f}, z={p[1]:.1f})")

check_file("web/public/data/roads.geojson")
check_file("web/public/data/paths.geojson")
check_file("web/public/data/grounds.geojson")
check_file("web/public/data/buildings.geojson")
