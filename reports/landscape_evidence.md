# Landscape evidence and limitations

All coordinates are local metres derived from the stored WGS84 origin. A hidden historical line is a coverage gap, not evidence of absence.

| Year | Roads / paths | Pedestrian lines | Woodland polygons | Positive evidence |
|---|---:|---:|---:|---|
| 1985 | 6 | 1 | 3 | 1984 aerial reference plus clear Landsat 1985-06-01 |
| 2005 | 1 | 0 | 3 | Municipal 2004 street drainage record plus clear Landsat 2005-05-23 |
| 2025 | 148 | 50 | 8 | Official OSM way/node versions selected at 2025-12-31, including woodland relation |

1985 road matches are interpretations of a publisher-dated 1984-10-03 aerial. Original USGS scene ID, independent georeferencing residuals and one-year changes remain unknown. Six interpreted lines are not a complete road inventory. Historical street width 6.5 m is an estimate consistent with a two-lane street; the 2017 newspaper describes a widening plan, not a completion date.

2005 footways remain unresolved. The municipal 2004 report confirms a lit forest connection from Sirenevy Boulevard to Solnechnaya but does not locate its polyline. The Google Earth 2005 mosaic was located and linked, but no geometry is digitised from it. Landsat cannot verify individual footpaths.

The 1985 and 2005 woodland vectors use conservative reviewed regions plus clear, high-NDVI 30 m pixels. Different season, canopy and sensor response mean their differences are not proof of forest loss. The 2025 OSM woodland includes inner clearings. Forest trees are procedural samples inside these polygons.

## Terrain comparison

FABDEM V1-2 bare-earth, EGM2008, ~30 m source, Copernicus 2011–2015 base. Same terrain in all periods; no historic earthworks inferred. The source 20 m sampled crop remains unchanged. Runtime 10 m interpolation uses 100 m Gaussian smoothing plus seven inferred building aprons; horizontal and vertical scales remain **1**. This is a modelling response to coarse DEM artifacts, not newly measured ground.

At house 6, the source corner-height range is 5.510 m; conditioned range is 1.241 m. At house 12 it changes from 2.139 m to 0.004 m. Along the main Solnechnaya polyline it changes from 10.546 m to 5.823 m. The source is retained for audit; street-level measurements are still needed. Building foundations now use the median corner base, and foundation textures no longer fabricate window rows.

## Photographic vegetation

38 explicit tree placements are inferred from 2025 panorama and pre-2013 licensed photo references. Coordinates, species, crowns and heights are approximate. They render only in 2025; modern trees are not automatically aged backwards. The 1976 courtyard photograph shows clearance and stumps at house 6, so present mature plantings cannot be assumed original. The 2000 eastward view from 12 confirms substantial canopy cover but does not survey individual 2005 trunks.

Sources, URLs and licenses: [source inventory](source_inventory.md), [access record](../docs/source-access.md).
