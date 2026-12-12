import xml.etree.ElementTree as ET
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

tree = ET.parse("map.osm")
root = tree.getroot()

nodes = {}
for n in root.findall("node"):
    nid = n.get("id")
    lat = float(n.get("lat"))
    lon = float(n.get("lon"))
    nodes[nid] = (lat, lon)

for w in root.findall("way"):
    wid = w.get("id")
    tags = {t.get("k"): t.get("v") for t in w.findall("tag")}
    if "Gate - 3" in tags.get("name", "") or wid == "1472466590":
        print(f"Way {wid}: {tags}")
        for nd in w.findall("nd"):
            nid = nd.get("ref")
            if nid in nodes:
                lat, lon = nodes[nid]
                x, z = lat_lng_to_local(lat, lon)
                print(f"   node {nid}: ({lat}, {lon}) -> local (x={x:.2f}, z={z:.2f})")
