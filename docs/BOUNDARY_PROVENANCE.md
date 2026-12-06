# Boundary asset inventory and validation

SEF Watch uses the medium-resolution GeoJSON files in
`data/Boundaries/geojson-medres/geojson/` for the map. The relevant layers are:

| Folder | Map features | Files | PSGC match against supplied 3Q 2026 workbook |
|---|---:|---:|---:|
| `country/medres/` | 18 regions | 1 | 18 / 18 |
| `provdists/medres/` | 149 cities and 1,493 municipalities | 88 | 1,642 / 1,642 |

The `regions/medres/` files contain province/district children. The
`municities/medres/` files contain barangay/submunicipality children. Neither
is needed to color the two map levels in the current PRD. Feature PSGC numbers
must be converted to zero-padded 10-character strings before joining to SEF.

Run the repeatable check from the repository root:

```bash
.venv/bin/python pipeline/validate_boundaries.py --output outputs/boundaries_validation.json
```

The 7 December 2026 check found no duplicate PSGC features, missing official
codes, unmatched shapes or empty polygon geometries in the two needed layers.
This validates the geographic *codes and feature presence*, not the legal
accuracy of every boundary line or the mapping of historical LGU records.

## Source and rights

The files match all 1,750 entries, byte for byte, in
[v1.1.1 `geojson-medres.zip`](https://github.com/faeldon/philippines-json-maps/releases/tag/v1.1.1)
from the [Philippine Administrative Boundaries JSON Maps
project](https://github.com/faeldon/philippines-json-maps). The archive SHA-256
matches the publisher's `SHA256SUMS` file. The release uses PSGC 3Q 2026.
The checked archive and extracted-content hashes are recorded in
[`config/boundaries.v1.json`](../config/boundaries.v1.json) and checked during
each validator run. Its underlying boundary shapes
come through [OCHA COD-AB Philippines](https://data.humdata.org/dataset/cod-ab-phl)
from NAMRIA and PSA. The project code and maps are MIT licensed, while the
underlying boundary data require CC BY-IGO attribution to NAMRIA and PSA via
OCHA. The map and repository documentation must carry both attributions.

The original extracted folder did not include a manifest. The release archive
was downloaded separately for this check; the verified metadata now lives in
the project manifest above.
