from PIL import Image, ImageDraw

img_path = r"C:\Users\ashri\.gemini\antigravity\brain\d94f8573-7c39-4768-9a94-21431a4d8657\.user_uploaded\media_1796024197120_484739f1.jpg"
img = Image.open(img_path).convert("RGB")

# Let's inspect along Y=40 (North boundary), Y=250 (Mid boundary), Y=350 (South boundary)
# Let's find:
# 1. Northwest corner of main roof:
# In the image, top-left white parapet corner
# Let's inspect RGB around (40 to 60, 30 to 50)
for y in range(35, 50, 3):
    for x in range(40, 70, 5):
        pass

# Let's measure manually by sampling pixels:
# Let's find corners:
# NW: x ~ 48, y ~ 38
# SW: x ~ 48, y ~ 250 (main block) / south terrace extends down to y ~ 370
# Junction (NE of main roof): x ~ 546, y ~ 38
# East arc NE corner: x ~ 546, y ~ 38 continues to x ~ 560, y ~ 38, then slopes down-right:
# Angle slopes to (x ~ 715, y ~ 115)
# Then drops down or slopes to (x ~ 740, y ~ 210)
# Then easternmost edge / tip: x ~ 740, y ~ 260
# Then slopes down-left to (x ~ 705, y ~ 320)
# Then connects back to south facade at (x ~ 540, y ~ 265)!

print("NW corner of main block: (~48, ~38)")
print("Junction where East Arc begins: (~546, ~38)")
print("Main block width in px: 546 - 48 = 498 px")
print("East Arc width in px: ~740 - 546 = 194 px")
print(f"East Arc ratio to main block: {194 / 498:.2f} (~39% of main block width!)")
