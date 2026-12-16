# Sample pack art

Draws a pack for every sample product of the demo menu and puts all products, real and sample, on one frame. The result
is `assets/menu/<product id>-480.webp` and `-1200.webp` (6:5, transparent), the only product pictures the menu uses.

```bash
python3 tools/sample-packs/cutouts.py     # 1. cuts a bud, a piece of rosin and a leaf out of the pitch's own stills
node tools/sample-packs/packs.mjs         # 2. draws the packs as SVG and captures them in headless Chrome
python3 tools/sample-packs/export.py      # 3. puts every product on the shared frame and writes the WebP files
```

Needs Python 3 with Pillow, Node 22+ and Google Chrome (`SR_CHROME=<path>` when it is not in the usual place). Steps 1 and
2 write to `tmp/packs/`, which is not committed. No image service is called.

- **To add a sample product:** add it to `src/content/menu.json` with a `pack` (`kind` and `look`; both lists are at the
  top of `packs.mjs`), then run steps 2 and 3.
- **To use a real photo:** put a cut-out on a transparent ground in `assets/photos/`, register it under `productPhotos` in
  `src/content/site.json`, name it as the product's `photo` in `menu.json`, then run step 3.
- The build stops when a product has no picture here.

The packs are drawings of invented products. Their brand names start with "Sample"; they carry no real logo, no licence
number and no warning text. Seventeen of them stand beside a cut-out from a generated still: those files carry the IPTC
label "composite with generative AI", and the site marks them `data-ai="generated"`.
