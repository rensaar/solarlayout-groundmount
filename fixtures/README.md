# Fixtures

Real sample files for the anti-corruption layers: site boundaries, PV module
specifications and inverter specifications. Parser and import tests read them
from this folder, as the architecture's testing strategy requires.

## Confidential files

The 3 corpora below are confidential. They live in `fixtures/private/`, which
git ignores, and stay there until a person marks a specific file as safe to
commit. A file marked safe is copied to `fixtures/public/` in its own commit,
with a line in the table at the end of this file. The corpus keeps its copy,
so its index stays complete.

This README names no confidential file, only the files marked safe at its end. Site file names identify candidate
sites, so they stay out of every tracked file, test names and messages
included. Tests read the files marked safe from `fixtures/public/`. A test
that needs a file only in `fixtures/private/` skips with a stated reason when
the folder is absent.

## Setting up `fixtures/private/`

Clone the 3 source repositories next to this one, then copy them in. The
copy leaves out each repository's `.git` folder and its fetch scripts.

```bash
for d in kmz pan ond; do rsync -a --exclude .git --exclude scripts ../solarlayout-$d-repo/ fixtures/private/$d/; done
```

The central-inverter file is not in `solarlayout-ond-repo`. Ask for it, and
put it in `fixtures/private/ond/ond/central/`.

## Corpora

| Folder                  | Source repository      | Commit    | Files | Format              |
| ----------------------- | ---------------------- | --------- | ----: | ------------------- |
| `fixtures/private/kmz/` | `solarlayout-kmz-repo` | `71d721c` | 1,508 | KMZ site boundary   |
| `fixtures/private/pan/` | `solarlayout-pan-repo` | `6ddc171` |   119 | PVsyst module PAN   |
| `fixtures/private/ond/` | `solarlayout-ond-repo` | `780c0d9` |   413 | PVsyst inverter OND |

Each corpus keeps its source's index file, which records the expected values
for every file: `kmz_areas.json`, `pan_index.json` and `ond_index.json`.
Tests compare parsed values with these indexes, or with
`public/expected.json` for the files marked safe, rather than with figures
copied into test code.

### KMZ site boundaries

Boundary polygons of candidate utility-scale sites, mostly in Rajasthan,
grouped by boundary area.

| Size class   | Boundary area         | Files |
| ------------ | --------------------- | ----: |
| `small`      | 100 to 300 acres      |    76 |
| `medium`     | 300 to 1,000 acres    | 1,069 |
| `large`      | 1,000 to 5,000 acres  |   296 |
| `mega`       | 5,000 to 9,000 acres  |    35 |
| `ultra`      | 9,000 to 11,000 acres |     8 |
| `ultra-plus` | over 11,000 acres     |    24 |

They test site import (phase 5): KMZ unpacking, KML parsing, polygons with
more than 1 part, area within the index's tolerance, and placement on the
map. The `ultra-plus` class tests import time and memory on the largest
sites.

### PAN module files

PVsyst module definitions from 5 manufacturers, published by the
manufacturers or characterised by independent laboratories.

| Size class   | Nominal power | Files |
| ------------ | ------------- | ----: |
| `under-400w` | below 400 W   |    27 |
| `400-500w`   | 400 to 500 W  |    31 |
| `500-600w`   | 500 to 600 W  |    44 |
| `600w-plus`  | 600 W or more |    17 |

They test the Equipment Catalog's PAN parser (phase 4): STC ratings,
temperature coefficients, cell layout, bifaciality and dimensions, against
`pan_index.json`.

### OND inverter files

PVsyst definitions of grid-tied inverters: string inverters from 8
manufacturers and 1 central inverter.

| Size class       | AC rating     | Files |
| ---------------- | ------------- | ----: |
| `residential`    | up to 20 kW   |   232 |
| `commercial`     | 20 to 100 kW  |   123 |
| `utility-string` | 100 to 500 kW |    58 |
| `central`        | 3,300 kW      |     1 |

They test the Equipment Catalog's OND parser (phase 4): AC ratings, MPPT
voltage window, maximum DC voltage, MPPT count and maximum and European
efficiency, against
`ond_index.json`. The `utility-string` and `central` classes are closest to
ground-mount projects. The central-inverter file came separately, so
`ond_index.json` does not list it. It has 3 MPPTs and 5 inputs, and its
efficiency curves are given at 3 input voltages.

## Gaps

- **No DEM or DXF samples yet.** Terrain needs a survey DEM before phase 6.
  DXF import is in the backlog, with no phase.
- **KML variations without a real sample.** Open boundaries, obstacles drawn as
  lines, items that are not shown, a self-crossing loop over 1 m², points
  for several plots and a second, corrected file of the same land have
  synthetic files only.
- **1 central inverter.** No manufacturer publishes OND files above 500 kW
  AC. The corpus has 1, supplied on request.
- **No tier-1 or Indian modules.** Their PAN files come from manufacturers on
  request.

## Files marked safe to commit

On 14 Dec 2026 the product owner marked 11 equipment files safe to commit:
1 for each way the PAN and OND formats vary, so the parser tests run on
every build without `fixtures/private/`. They are published by their
manufacturers, except the central inverter's, which was supplied on request
and renamed from its original, non-ASCII name. `public/expected.json` holds
each file's expected values, taken from `pan_index.json` and `ond_index.json`
(the central inverter's read from the file by hand), its source and its
SHA-256.

| File                                                      | Variation it covers                                   |
| --------------------------------------------------------- | ----------------------------------------------------- |
| `public/pan/Heliene_144HC-585-M10-NTYP-SL-Bifacial_2.PAN` | Bifacial; Windows-1252 text                           |
| `public/pan/Heliene_132HC-535-M10-NTYP-SL.PAN`            | Monofacial: `BifacialityFactor` is 0                  |
| `public/pan/Silfab_SIL-440QD.PAN`                         | No `muVocSpec` key                                    |
| `public/pan/Silfab_SLG350M.PAN`                           | No `Weight` and no `VMaxIEC` keys                     |
| `public/pan/Silfab_SIL-630-XL.PAN`                        | Plain ASCII                                           |
| `public/ond/CPS_CPS-SCH350KTL-DO-US-800.OND`              | Utility string, 3-phase; UTF-8 with a byte-order mark |
| `public/ond/Solis_S6-EH1P16K03-NV-YD-L-V1.0.OND`          | Single phase                                          |
| `public/ond/Fronius_Galvo-3.1-1.OND`                      | High-frequency transformer                            |
| `public/ond/Solis_Solis-255K-EHV-5G-PLUS-V1.OND`          | Display unit W; PVsyst still stores kW                |
| `public/ond/SMA_Sunny-Tripower-60-10-APP02.OND`           | Windows-1252 text                                     |
| `public/ond/Sungrow_SG3300UD-20_20230419_V1.OND`          | Central inverter: 3,300 kW, 3 MPPTs, 5 inputs         |

On 17 Dec 2026 the product owner supplied 14 KML and KMZ files and marked them
safe to commit. `public/expected.json` holds the number of points, lines,
areas, holes and folders in each file, and its SHA-256. 3 of them, `Kanotiya.kmz`,
`Karni-Nagar.kmz` and `Thoombali.kmz`, are also in `fixtures/private/kmz/`. The
rest of that corpus stays confidential. What the files mean for the Site model
is in the [Site interview](../docs/domain/site/interview.md#input-3-14-sample-files-17-dec-2026).

| File                              | Variation it covers                                                       |
| --------------------------------- | ------------------------------------------------------------------------- |
| `public/kml/Balaton.kmz`          | 1 plot, 2 ponds inside it and a transmission line                         |
| `public/kml/Bellary.kmz`          | CAD export: 2 plots and a substation area among 755 shapes                |
| `public/kml/Bijabagri.kml`        | Survey points only, no line or area                                       |
| `public/kml/Budharmora.kmz`       | 8 survey parcels that share edges, with small overlaps and gaps           |
| `public/kml/Egypt.kmz`            | 1 plot with a pond, an obstruction and a transmission line; outside India |
| `public/kml/Kanotiya.kmz`         | 1 boundary of 4,482 ha, with extra data fields                            |
| `public/kml/Karni-Nagar.kmz`      | 1 boundary of 7,426 ha with 2,873 points, the most in this set            |
| `public/kml/KORETI.kml`           | No KML namespace; 1 item holds 7 boundaries, outside any area element     |
| `public/kml/Kudlugi.kmz`          | 6 plots apart from each other, with the area in each name                 |
| `public/kml/Lakhusar_cleaned.kmz` | 2 boundaries with many repeated points; made from `lakhusar_input.kmz`    |
| `public/kml/lakhusar_input.kmz`   | CAD export: 15,672 shapes, no clear plot                                  |
| `public/kml/Salgar.kmz`           | Land records: 4,184 shapes, areas with holes, XML that is not well formed |
| `public/kml/Solapur.kmz`          | 6 plots, 17 ponds, 2 lines; 2 areas cross themselves                      |
| `public/kml/Thoombali.kmz`        | 1 boundary of 4,418 ha, with extra data fields                            |

12 more files are synthetic, because no real sample covers these variations.
Their names start with `synthetic-`, and the text inside each file says that it
is not a real site. `public/expected.json` also holds the size of each gap and
the number of items that are not shown.

| File                                            | Variation it covers                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------------ |
| `public/kml/synthetic-drawn-lines.kml`          | 1 plot, with a road, a stream and a canal drawn as lines                       |
| `public/kml/synthetic-not-shown.kmz`            | 1 plot, with an image overlay, a 3D model and a link to another file           |
| `public/kml/synthetic-open-boundary.kml`        | 2 open boundaries, with gaps of 40 m and 150 m                                 |
| `public/kml/synthetic-walked-points.kml`        | 12 corner points of 1 plot, in walking order                                   |
| `public/kml/synthetic-crossing.kml`             | 1 area whose boundary crosses itself, with a loop of 100 m²                    |
| `public/kml/synthetic-external-entity.kml`      | A DTD with an external entity, which is refused                                |
| `public/kml/synthetic-points-several-plots.kml` | 12 corner points of 3 plots, told apart by the start of their names            |
| `public/kml/synthetic-two-points.kml`           | 2 survey points, too few to make a plot                                        |
| `public/kml/synthetic-corrected-before.kml`     | 2 plots, with a transmission line across 1 of them                             |
| `public/kml/synthetic-corrected-after.kml`      | The same land: 1 plot is corrected, 1 is the same and the line moves 5 m       |
| `public/kml/synthetic-added-by-hand-before.kml` | 2 plots and a road that ends in Plot 1, to add trees to by hand                |
| `public/kml/synthetic-added-by-hand-after.kml`  | The same land without Plot 2, with a tree 2 m from the end of the road         |
| `public/kml/synthetic-moved-match-before.kml`   | 2 plots that share half their land                                             |
| `public/kml/synthetic-moved-match-after.kml`    | The same 2 plots: 1 is the same and the other moves 10 m east                  |
| `public/kml/synthetic-one-plot.kml`             | 1 plot, which the next file splits                                             |
| `public/kml/synthetic-split-plot.kml`           | The same land as 2 plots; imported before `synthetic-one-plot.kml`, they merge |
