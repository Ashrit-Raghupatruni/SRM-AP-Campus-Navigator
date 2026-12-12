from PIL import Image

img = Image.open(r"C:\Users\ashri\.gemini\antigravity\brain\d94f8573-7c39-4768-9a94-21431a4d8657\.user_uploaded\media_1796024197120_484739f1.jpg")

# Key Reference Points in Image:
# 1. Main Block NW corner: (50, 40)
# 2. Main Block NE corner (roof level): (546, 40)
# 3. Main Block SW corner (roof level): (50, 248)
# 4. Main Block SE corner (where it joins East arc): (546, 248)
#
# East Arc Points:
# 5. Top edge extends slightly east: (556, 40)
# 6. Upper chamfer/diagonal: from (556, 40) down-right to (718, 114)
# 7. Eastern vertical / slightly angled facet: from (718, 114) down-right to (742, 192), then to (742, 260)
# 8. Lower chamfer: from (742, 260) down-left to (708, 318)
# 9. Return to south facade / lower wing: from (708, 318) towards (546, 265)
#
# South Terrace / Courtyard:
# 10. South lower wing starts from West: (100, 255)
# 11. Angles south-east down to (270, 395)
# 12. Flat horizontal segment with square grid skylights: (270, 395) to (355, 395)
# 13. Angles back north-east: (355, 395) to (440, 340)
# 14. Steps/tapers back to (546, 265)

# Scale factors:
# In local meters, Main Block NW is at x = -196.44, z = 219.27 (North edge)
# Main Block NE is at x = -115.72, z = 219.27
# Width = 80.72 meters for 496 pixels -> 80.72 / 496 = 0.1627 meters / pixel!
# Height = (248 - 40) * 0.1627 = 33.85 meters!
# In Z, North edge is 219.27, so South edge of main block is 219.27 + 33.85 = 253.12!
# Let's check our KML Z range: [219.27, 254.31 for main block, 274.83 for south annex]!
# 254.31 - 219.27 = 35.04 meters!
# 35.04 / 208 = 0.1685 meters / pixel!
# The scale is remarkably consistent: ~0.165 meters / pixel!

scale_x = 80.72 / 496.0
scale_z = 35.04 / 208.0

print(f"Scale: {scale_x:.4f} m/px (X), {scale_z:.4f} m/px (Z)")

# Let's calculate the real-world local (x, z) of the East Arc vertices:
# Origin (NW corner): x0 = -196.44, z0 = 219.27, px0 = 50, pz0 = 40
def px_to_local(px, py):
    x = -196.44 + (px - 50) * scale_x
    z = 219.27 + (py - 40) * scale_z
    return round(x, 2), round(z, 2)

east_arc_pts = [
    (546, 40),   # Junction NE
    (556, 40),   # Start of chamfer
    (718, 114),  # NE chamfer corner
    (742, 192),  # East facet upper
    (742, 260),  # East facet lower
    (708, 318),  # SE chamfer corner
    (546, 265),  # Return to south facade
]

print("\nEast Arc Local Coordinates (x, z):")
for px, py in east_arc_pts:
    lx, lz = px_to_local(px, py)
    print(f"  Pixel ({px}, {py}) -> Local (x={lx}, z={lz})")
