from PIL import Image

img_path = r"C:\Users\ashri\.gemini\antigravity\brain\d94f8573-7c39-4768-9a94-21431a4d8657\.user_uploaded\media_1796024197120_484739f1.jpg"
img = Image.open(img_path)
w, h = img.size
print(f"Image dimensions: {w} x {h}")
