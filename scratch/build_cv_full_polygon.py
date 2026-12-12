from math import pi, cos

CAMPUS_LAT = 16.46408
CAMPUS_LNG = 80.50688
EARTH_RADIUS = 6378137.0

def local_to_lat_lng(x, z):
    mean_lat = (CAMPUS_LAT * pi) / 180.0
    d_lat = (-z) / EARTH_RADIUS * (180.0 / pi)
    d_lng = x / (EARTH_RADIUS * cos(mean_lat)) * (180.0 / pi)
    return CAMPUS_LNG + d_lng, CAMPUS_LAT + d_lat

def lat_lng_to_local(lat, lng):
    mean_lat = (CAMPUS_LAT * pi) / 180.0
    d_lat = (lat - CAMPUS_LAT) * (pi / 180.0)
    d_lng = (lng - CAMPUS_LNG) * (pi / 180.0)
    x = EARTH_RADIUS * d_lng * cos(mean_lat)
    y = EARTH_RADIUS * d_lat
    return x, -y

# Vertices of CV Raman Block:
# Traced counter-clockwise or clockwise:
# North edge: from West (-196.44, 219.27) to East (-115.72, 219.27)
# East Side Arc:
#   (-114.09, 219.27)
#   (-87.73, 231.74)
#   (-83.82, 244.88)
#   (-83.82, 256.33)
#   (-89.36, 266.10)
#   (-115.72, 257.17)
# South Facade:
#   From (-115.72, 257.17) to (-156.58, 256.97) -> (-157.44, 261.99) -> (-158.41, 264.13)
#   South Courtyard:
#   (-166.20, 271.95) -> (-180.82, 274.83) -> (-181.77, 263.55) -> (-174.40, 255.66) -> (-194.37, 254.31)
# West Edge:
#   (-194.37, 254.31) -> (-196.44, 219.27)

full_local_polygon = [
    (-196.44, 219.27), # NW corner
    (-115.72, 219.27), # Main tower NE junction
    (-114.09, 219.27), # East arc start
    (-87.73, 231.74),  # East arc NE chamfer
    (-83.82, 244.88),  # East arc upper east tip
    (-83.82, 256.33),  # East arc lower east tip
    (-89.36, 266.10),  # East arc SE chamfer
    (-115.72, 257.17), # East arc return to tower
    (-156.58, 256.97), # Main tower south wall
    (-157.44, 261.99), # Stepped transition
    (-158.41, 264.13), # Stepped transition
    (-166.20, 271.95), # South annex terrace SE
    (-180.82, 274.83), # South annex terrace SW
    (-181.77, 263.55), # South terrace step
    (-174.40, 255.66), # South terrace step
    (-194.37, 254.31), # West annex SW corner
    (-196.44, 219.27), # Closing to NW corner
]

print(f"Total polygon vertices: {len(full_local_polygon)}")
gps_coords = []
for x, z in full_local_polygon:
    lng, lat = local_to_lat_lng(x, z)
    gps_coords.append([round(lng, 7), round(lat, 7)])

print("\nGPS Coordinates for buildings.geojson:")
print(gps_coords)
