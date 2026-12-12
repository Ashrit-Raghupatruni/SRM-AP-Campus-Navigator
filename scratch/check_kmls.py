import os
import xml.etree.ElementTree as ET

kml_dir = r"C:\Users\ashri\Downloads\Remote Sensing and GIS\GIS\google earth"
for fname in os.listdir(kml_dir):
    if fname.endswith(".kml"):
        path = os.path.join(kml_dir, fname)
        try:
            tree = ET.parse(path)
            root = tree.getroot()
            # print all Placemark names
            names = [p.findtext("{http://www.opengis.net/kml/2.2}name") for p in root.iter("{http://www.opengis.net/kml/2.2}Placemark")]
            print(f"{fname}: {names}")
        except Exception as e:
            print(f"Error {fname}: {e}")
