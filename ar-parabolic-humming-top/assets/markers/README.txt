Place your custom AR.js pattern files (.patt) in this folder.

============================================================
HOW TO GENERATE A .patt FILE
============================================================

1. Open the AR.js marker generator:
   https://jeromeetienne.github.io/AR.js/three.js/examples/marker-training/examples/generator.html

2. Upload an image with a high-contrast, asymmetric, square design.
   Avoid faces, photos, gradients, and rotational symmetry.

3. Set "Pattern Ratio" to 0.5 (this matches the default in this app).

4. Click "DOWNLOAD MARKER" -> save the printed-marker PNG (with the
   black border). Print it on paper at roughly 8 - 12 cm wide.

5. Click "DOWNLOAD PATTERN FILE" -> save the .patt file.

6. Copy the .patt file into this folder (assets/markers/).

7. Edit assets/markers/markers.json and add an entry pointing to
   your new .patt file. Example:

   {
     "markers": [
       {
         "id":         "my-custom",
         "name":       "My Custom Marker",
         "patternUrl": "./assets/markers/pattern-my-custom.patt"
       }
     ]
   }

8. Reload the app. The Status panel should say:
   "Detected: My Custom Marker" when the camera sees the printed marker.

============================================================
DEFAULT MARKER FILENAME
============================================================

The application falls back to:

   ./assets/markers/pattern-parabolic-top.patt

if markers.json is missing or invalid. Saving your file with that
name therefore guarantees it will be found even without a manifest.

============================================================
WHY .patt INSTEAD OF BARCODE MARKERS
============================================================

.patt markers let you use any custom artwork. Barcode markers
(matrix codes) are faster to detect but visually fixed - we use
.patt because the lab work asks for custom marker designs.
