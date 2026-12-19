# Star catalogue

`bsc5.dat` is the Yale Bright Star Catalogue, 5th revised edition (Hoffleit & Warren 1991),
9,110 fixed-width ASCII lines, 9,096 with a visual magnitude. It is public-domain
astronomical data, downloaded 2026-12-19 from tdc-www.harvard.edu/catalogs/bsc5.dat.gz.

Columns used (0-based Python slices, checked against Sirius, Canopus and Alpha Centauri):

| Field | Slice | Notes |
|---|---|---|
| Name | `[4:14]` | Bayer/Flamsteed, may be blank |
| RA J2000 | `[75:77]` h, `[77:79]` m, `[79:83]` s | |
| Dec J2000 | `[83]` sign, `[84:86]` deg, `[86:88]` arcmin, `[88:90]` arcsec | |
| V magnitude | `[102:107]` | blank for the 14 non-stellar entries: skip them |
| B-V | `[109:114]` | may be blank: fall back to a neutral colour |

Check values: Sirius RA 06 45 08.9, Dec -16 42 58, V -1.46, B-V 0.00.
Canopus RA 06 23 57.1, Dec -52 41 45, V -0.72, B-V +0.15.
