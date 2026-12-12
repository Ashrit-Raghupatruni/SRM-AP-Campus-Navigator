from PIL import Image

img = Image.open(r"C:\Users\ashri\.gemini\antigravity\brain\d94f8573-7c39-4768-9a94-21431a4d8657\.user_uploaded\media_1796024197120_484739f1.jpg")
w, h = img.size

# Let's crop the East Arc specifically
# X from 450 to 800, Y from 20 to 380
east_crop = img.crop((450, 20, 800, 380))
east_crop.save(r"C:\Users\ashri\SRMAP MAP\scratch\cv_east_arc_crop.png")

# Let's crop the South Facade stepped terrace
# X from 40 to 600, Y from 200 to 450
south_crop = img.crop((40, 200, 600, 450))
south_crop.save(r"C:\Users\ashri\SRMAP MAP\scratch\cv_south_crop.png")

print("Saved crops to scratch/")
