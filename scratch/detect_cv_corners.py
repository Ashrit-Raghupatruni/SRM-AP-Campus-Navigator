from PIL import Image

img_path = r"C:\Users\ashri\.gemini\antigravity\brain\d94f8573-7c39-4768-9a94-21431a4d8657\.user_uploaded\media_1796024197120_484739f1.jpg"
img = Image.open(img_path)
w, h = img.size

# Let's find coordinates by inspecting pixel values along rows and columns
# Main building features:
# North edge of main block (Y around 35-45)
# West edge of main block (X around 40-55)
# South edge of main block (Y around 250-260 for main block, 380-400 for south wing)
# Junction between main block and eastern arc (X around 530-550)
# Easternmost point of side arc (X around 740-760)

print(f"Image W: {w}, H: {h}")
