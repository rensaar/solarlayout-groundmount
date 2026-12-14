# Fixtures

Real sample files for the anti-corruption layers: site boundaries, PV module
specifications and inverter specifications. Parser and import tests read them
from this folder, as the architecture's testing strategy requires.

## Confidential files

The 3 corpora below are confidential. They live in `fixtures/private/`, which
git ignores, and stay there until a person marks a specific file as safe to
commit. A file marked safe moves to `fixtures/public/` in its own commit, with
a line in the table at the end of this file.

This README names no confidential file. Site file names identify candidate
sites, so they stay out of every tracked file, test names and messages
included. Tests refer to a file by its path under `fixtures/private/`, and
skip with a stated reason when the folder is absent.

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
Tests compare parsed values with these indexes rather than with figures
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
voltage window, maximum DC voltage, MPPT count and efficiency curves, against
`ond_index.json`. The `utility-string` and `central` classes are closest to
ground-mount projects. The central-inverter file came separately, so
`ond_index.json` does not list it. It has 3 MPPTs and 5 inputs, and its
efficiency curves are given at 3 input voltages.

## Gaps

- **No KML, DXF or DEM samples yet.** Site import needs plain KML and DXF
  files, and Terrain needs a survey DEM. They are needed before phases 5
  and 6.
- **1 central inverter.** No manufacturer publishes OND files above 500 kW
  AC. The corpus has 1, supplied on request.
- **No tier-1 or Indian modules.** Their PAN files come from manufacturers on
  request.

## Files marked safe to commit

None yet.
