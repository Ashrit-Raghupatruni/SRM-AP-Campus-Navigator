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

# Gate 3 Origin (Base center on the boundary line):
GATE3_X = 186.0
GATE3_Z = -35.5

print("Gate 3 Center GPS:", local_to_lat_lng(GATE3_X, GATE3_Z))

# 1. Delta-Chevron Canopy Footprint (28m wide base, 18m forward sweep pointing west to apex):
# Base: X = 189.0, Z from -49.5 to -21.5
# Apex: X = 171.0, Z = -35.5
canopy_local = [
    (189.0, -49.5), # North base corner
    (171.0, -35.5), # West pointing apex
    (189.0, -21.5), # South base corner
    (189.0, -49.5)  # Close
]
canopy_gps = [list(local_to_lat_lng(x, z)) for x, z in canopy_local]
print("\nCanopy GPS:", canopy_gps)

# 2. South Green Island (Left in photo, Z in [-21.5, -5.0], X in [152.0, 178.0]):
# Teardrop curved lawn bounded by driveway
south_island_local = [
    (176.0, -20.0),
    (174.0, -12.0),
    (168.0, -6.0),
    (158.0, -6.0),
    (152.0, -12.0),
    (155.0, -20.0),
    (164.0, -23.0),
    (176.0, -20.0)
]
south_island_gps = [list(local_to_lat_lng(x, z)) for x, z in south_island_local]
print("\nSouth Island GPS:", south_island_gps)

# 3. North Green Island (Right in photo, Z in [-64.0, -49.0], X in [152.0, 178.0]):
north_island_local = [
    (176.0, -51.0),
    (165.0, -48.0),
    (155.0, -51.0),
    (152.0, -59.0),
    (158.0, -65.0),
    (168.0, -65.0),
    (174.0, -59.0),
    (176.0, -51.0)
]
north_island_gps = [list(local_to_lat_lng(x, z)) for x, z in north_island_local]
print("\nNorth Island GPS:", north_island_gps)

# 4. Promenade Green Buffer Strip (linear strip between vehicle lane and tiled promenade):
# Runs along the avenue heading west: from X = 152.0 to X = 100.0, Z = -40.0 to -41.5
promenade_buffer_local = [
    (152.0, -40.0),
    (100.0, -40.0),
    (100.0, -41.5),
    (152.0, -41.5),
    (152.0, -40.0)
]
promenade_buffer_gps = [list(local_to_lat_lng(x, z)) for x, z in promenade_buffer_local]
print("\nPromenade Buffer GPS:", promenade_buffer_gps)

# 5. Tiled Pedestrian Promenade (Checkered grid walkway):
# Runs along X = 152.0 to X = 100.0, Z = -41.5 to -45.5 (4.0m wide)
promenade_local = [
    (152.0, -41.5),
    (100.0, -41.5),
    (100.0, -45.5),
    (152.0, -45.5),
    (152.0, -41.5)
]
promenade_gps = [list(local_to_lat_lng(x, z)) for x, z in promenade_local]
print("\nPromenade Walkway GPS:", promenade_gps)
