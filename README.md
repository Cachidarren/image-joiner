# Image Joiner

Join two or more images into one, horizontally or vertically, entirely in the browser.

- Drag and drop, paste, or browse to add images
- Reorder, remove, choose horizontal or vertical
- Match largest edge or keep original sizes, with gap, padding and background options
- **Add image** tab: place overlays on the joined result (or on an uploaded base image) — drag or resize on the preview with mouse or touch, snap to corners/center, opacity, rounded corners, border, layer order, and remove
- Export as PNG (with optional transparency) or JPEG, or share/copy the result — overlays are included

No uploads: everything runs locally with the Canvas API.

Run locally: `python3 -m http.server 5175`

Layout math unit tests: `node tests/layout.test.js`
