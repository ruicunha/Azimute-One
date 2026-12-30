# Navigational Chart Compatibility Matrix

**Status:** Preliminary Phase 0 inventory; no format is yet declared production-supported.  
**Related:** US #85, ADR-0003, [Navigational Chart Provider and Portrayal Boundary](navigational-chart-provider-contract.md)

This matrix separates upstream/project claims from Azimute One validation. OpenCPN's documented support is a reference point, not an automatic compatibility or licensing grant for Azimute One.

| Format / source | OpenCPN reference status | Azimute One evidence today | Project classification | Main gaps / restrictions |
|---|---|---|---|---|
| S-57 ENC | Supported by OpenCPN with S-52 portrayal | Experimental parser and MapLibre rendering in `prototypes/chart-engine` | Experimental; reusable parser candidate | Full S-52 portrayal, updates, exact coverage, scale-dependent portrayal, validation against OpenCPN, ARM64/x86-64 benchmark |
| S-63 ENC | Supported by OpenCPN through a two-part plugin and permit workflow | No S-63 implementation | Vendor-authorized integration | Encryption, permits, commercial/plugin terms and authorized SDK/component access |
| BSB/KAP v1–3 | Documented OpenCPN raster support | No production reader; no validated POC in current chart-engine README | Reusable engine/library candidate | Projection/georeferencing, colour tables, raster reprojection/resampling, performance and source rights |
| BSB4 / Fugawi BAP | OpenCPN documentation describes plugin-dependent support; some components are non-free/platform-limited | None | Vendor-authorized integration | Plugin availability, platform restrictions, licence and distribution |
| MBTiles raster tiles | OpenCPN documents MBTiles display; its manual explicitly distinguishes MBTiles from nautical charts | POC extracts MBTiles into static XYZ tiles during build | Experimental raster display; not a navigational chart format by itself | Direct indexed access, no-copy workflow, metadata/attribution, projection/zoom constraints and data rights |
| GeoTIFF | Not established by the reviewed OpenCPN chart-format list as a core nautical-chart format | No validated implementation | Adapter/library candidate for georeferenced raster context | CRS, geotransform, datum, overviews, rendering and whether data is an actual authorized chart |
| CM93 V2 | Listed by OpenCPN as supported legacy format | Experimental directory inventory, decoder and rendering; 11,434/11,435 cell-header checks documented | Experimental | One outlier under investigation; portrayal not compared/validated against OpenCPN; proprietary legacy data and decode/redistribution rights |
| CM93 V3 / later preprocessed C-MAP | OpenCPN docs state later preprocessed proprietary SENC is not supported | None | Unsupported/deferred unless vendor-authorized | Proprietary format, no known permitted decoder path |
| oeSENC / oeRNC | OpenCPN ecosystem supports vendor-distributed encrypted formats through O-Charts | None | Vendor-authorized integration | Proprietary format, plugin/SDK, account/permit, terms and distribution restrictions |
| S-101 ENC | No support established in the reviewed OpenCPN chart-format references | None | Unsupported/deferred pending engine and data review | Product/engine maturity, portrayal implementation, data availability, validation and licensing |
| Navionics / Garmin / other proprietary formats | OpenCPN documentation identifies various proprietary sources as unsupported absent vendor plugin/integration | None | Unsupported/deferred or vendor-authorized | No generic conversion assumption; vendor permission/SDK required |
| NOAA sample ENC collection | NOAA publishes S-57 ENC datasets; OpenCPN supports S-57 | Current prototype uses sample NOAA ENC archives | Experimental test fixture | Not a global collection; catalogue coverage/scale values are partly hand-maintained and must be extracted/validated |

## Interpretation rules

- **No format is production-supported** merely because OpenCPN supports it or because a parser can read some of its bytes.
- S-57 must be evaluated together with S-52 portrayal and relevant update/quality behaviour.
- S-63, oeSENC/oeRNC, CM93 and other proprietary/encrypted sources require separate technical and legal assessment. An OpenCPN plugin is not automatically reusable by Azimute One.
- MBTiles is a tile container. It may contain a raster chart, contextual map or other imagery; the container alone does not establish nautical-chart authority.
- Raster image rendering does not automatically validate georeferencing, datum, projection or chart status.
- CM93 V2 remains experimental and must not be presented as a validated chart source.
- Existing user chart directories should be referenced and indexed in place. Any conversion or cache must be explicit, regenerable where possible, and must not replace the original data.

## Sources

- OpenCPN supported formats: https://opencpn.org/wiki/dokuwiki/doku.php?id=opencpn:manual_advanced:charts:formats
- OpenCPN chart settings and S-57/S-63 overview: https://opencpn.org/wiki/dokuwiki/doku.php?id=opencpn:manual_basic:set_options:charts
- OpenCPN MBTiles distinction: https://opencpn.org/wiki/dokuwiki/doku.php?id=opencpn:manual_advanced:charts:mbtiles
- OpenCPN licensed chart sources: https://opencpn.org/wiki/dokuwiki/doku.php?id=opencpn:manual_advanced:charts:sources
- Current Azimute One prototype baseline: ../../prototypes/chart-engine/README.md
