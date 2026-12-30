# Navigational Chart Provider and Portrayal Boundary

**Status:** Proposed; subject to Phase 0 feasibility and licensing review  
**Related:** EPIC #80, US #85, ADR-0001, ADR-0002  
**Scope:** Authoritative navigational chart datasets and their format-specific portrayal. Contextual base cartography and application-owned overlays are outside this contract.

## 1. Purpose and non-negotiable boundaries

Navigational charts are managed independently from contextual base cartography. The chart subsystem owns discovery, catalogue metadata, dataset lifecycle, format-specific decoding and portrayal. The base-map provider contract in US #82 must not be extended to absorb chart semantics or safety responsibilities.

MapLibre is a candidate viewport/composition technology, not a nautical chart engine. It does not by itself provide S-57 decoding, S-52 portrayal, chart quilting, chart update handling, or validation of chart content. A chart engine may use its own rendering implementation and expose a controlled integration surface to Azimute One. The exact rendering bridge remains a Phase 0 feasibility decision.

The following boundaries are mandatory:

- Chart data and contextual base-map data remain separate in the catalogue, contracts, status, attribution and UI.
- Only a format-specific chart implementation may claim a dataset is a supported navigational chart.
- Parsing geometry or drawing features is not equivalent to correct chart portrayal.
- S-57 support is incomplete without the applicable S-52 portrayal path and relevant mariner settings.
- Unknown, invalid, stale or unsupported chart content must be reported; it must not be silently omitted while implying complete coverage.
- No chart format is declared supported until decoding, portrayal, coordinate handling, coverage/scale behaviour, licensing and validation have been completed.
- Operational overlays (own-ship, routes, tracks, AIS, alarms) remain application-owned and are not embedded into chart-provider datasets.

## 2. Logical responsibilities

### 2.1 Chart catalogue and source manager

The catalogue is Azimute One-owned and:

- Registers user-selected chart directories or individual chart sources by reference.
- Avoids copying, converting or modifying original chart files unless a separately approved import workflow explicitly requires it.
- Scans and indexes supported datasets, cells, editions, coverage, compilation scale, projection/CRS, update status and provenance where the format exposes them.
- Retains the original source path and dataset identity so the user can repair or remove a source without losing files.
- Reports unsupported files, corrupt cells, incomplete exchange sets, duplicate editions and missing dependencies.
- Separates durable source datasets from regenerable indexes, thumbnails, SENC caches or render caches.
- Performs expensive scanning/indexing asynchronously and makes progress and partial failures visible.

A catalogue entry is descriptive metadata, not proof that the chart is safe, current or correctly portrayed.

### 2.2 Chart format adapter

A format adapter is responsible for:

- Detecting and validating a format using format evidence, not filename extension alone.
- Reading format-specific metadata and update/edition information.
- Exposing exact geographic coverage (preferably polygons, not approximate bounding boxes), scale denominator/compilation scale, coordinate reference and datum information where defined.
- Opening and closing dataset handles and reporting structured errors.
- Declaring its actual capabilities and known limitations.
- Preserving source data and provenance; never silently rewriting the user's chart collection.

A format adapter may delegate decoding to a reusable library or an external engine.

### 2.3 Chart portrayal engine

The portrayal engine is responsible for the meaning and rendering of chart objects:

- S-57 ENC must use an appropriate S-52 presentation implementation; raw GeoJSON styling is not an S-52 portrayal implementation.
- Raster charts must preserve georeferencing, projection, datum and pixel registration/colour semantics.
- Proprietary/encrypted formats may only be supported through an authorized implementation and permitted data access.
- Scale-dependent display, symbolization, text placement, decluttering, safety-relevant symbology, colour schemes and mariner settings belong to the relevant chart portrayal implementation.
- The engine reports unsupported objects, portrayal warnings, invalid data and any limitations affecting completeness.

The engine must not take ownership of application navigation state or operational overlays.

### 2.4 Chart composition and viewport bridge

Azimute One owns chart selection, composition policy and viewport state. The chart engine owns format-specific portrayal. The bridge between them must preserve:

- A common, explicit viewport model (geographic centre/extent, display dimensions, device-pixel ratio, rotation/orientation and display scale).
- Consistent coordinate transformation and pixel alignment between chart portrayal and contextual base map.
- Chart layer ordering above contextual base cartography and below application-owned operational overlays.
- Chart coverage boundaries, scale transitions and gaps.
- A way to identify/query chart objects without confusing contextual base-map features with chart objects.

The final rendering surface is intentionally not fixed by this ADR. Candidates include a native chart canvas, a rendered raster/texture layer synchronized with MapLibre, or a dedicated chart-rendering process. Each must be tested for projection correctness, visual alignment, performance and maintainability before selection. MapLibre must not be forced to reinterpret authoritative chart objects as generic styled vector features merely to simplify integration.

## 3. Reference contract (conceptual)

The following TypeScript shape communicates responsibilities only. It is not production code and does not authorize creation of the application workspace before Phase 0 exits.

```ts
type ChartDatasetId = string;
type ChartEngineId = string;

interface ChartDatasetReference {
  readonly id: ChartDatasetId;
  readonly sourceUri: string; // local path or explicitly supported source reference
  readonly format: string;
}

interface ChartDatasetMetadata {
  readonly id: ChartDatasetId;
  readonly format: string;
  readonly edition?: string;
  readonly updateNumber?: string;
  readonly compilationScale?: number;
  readonly coverage: readonly GeoJSON.MultiPolygon[];
  readonly crs?: string;
  readonly horizontalDatum?: string;
  readonly verticalDatum?: string;
  readonly validFrom?: string;
  readonly lastUpdate?: string;
  readonly provenance: string;
  readonly warnings: readonly string[];
}

interface ChartEngineCapabilities {
  readonly formats: readonly string[];
  readonly supportsUpdates: boolean;
  readonly supportsExactCoverage: boolean;
  readonly supportsObjectQuery: boolean;
  readonly supportsScaleDependentPortrayal: boolean;
  readonly supportsDayDuskNight: boolean;
  readonly supportsChartQuilting: boolean;
}

interface ChartEngineAdapter {
  readonly id: ChartEngineId;
  getCapabilities(): Promise<ChartEngineCapabilities>;
  inspect(reference: ChartDatasetReference): Promise<ChartDatasetMetadata>;
  open(reference: ChartDatasetReference): Promise<void>;
  close(datasetId: ChartDatasetId): Promise<void>;
  // Viewport rendering/identification API is finalized only after the Phase 0 spike.
}
```

The concrete contract must distinguish source/catalogue errors, format/decoder errors, portrayal warnings, missing coverage, unsupported capabilities and rendering failures. A provider outage must not be confused with a chart coverage gap.

## 4. Chart selection and quilting requirements

The production chart selector must use real chart metadata and visible viewport geometry. It must not depend on a fixed sample grid or approximate global bounding boxes.

At minimum, selection must consider:

- Actual chart coverage intersecting the visible viewport.
- Compilation scale versus requested display scale and over-/under-scale limits.
- Chart family/format compatibility and any projection constraints.
- Edition/update status and duplicate/superseded cells.
- A deterministic preference policy when multiple charts cover the same area.
- Gaps and boundaries between charts, with explicit status where no suitable chart exists.

Quilting must render each selected chart only within its assigned coverage region (or use an equivalent proven masking strategy), avoiding duplicated overlapping features and preserving the selected chart's portrayal. Zooming should promote appropriate larger-scale coverage where available; panning should retain a coherent quilt without loading unrelated datasets. Any fallback to a different chart family or format must be explicit and tested.

OpenCPN's documented quilting behaviour provides a useful reference: charts of appropriate scale are selected across the viewport and larger-scale charts become available as the user zooms in. Its implementation and exact selection rules must be studied in source rather than approximated from the user manual alone.

## 5. Existing Azimute One prototype baseline

The current `prototypes/chart-engine` is a Phase 0 technology spike and must remain isolated from the future application runtime until the feasibility gate is passed.

Current documented capabilities:

- MapLibre viewport and dynamic S-57 sample chart loading via `@s57-parser/s57` and `@s57-parser/maplibre`.
- A chart catalogue and coarse viewport quilt selection.
- Local ENC file/exchange-set inspection.
- CM93 V2 directory inventory and an experimental decoder/GeoJSON path.
- CM93 viewport cell selection, coverage quilting, polygon clipping, worker processing and cache experiments.
- Optional raster display from MBTiles through a build-time tile extraction path.

Known limitations recorded by the prototype:

- S-57 portrayal is simplified and not a complete/validated S-52 implementation.
- ENC catalogue metadata and coverage/scale values include manually maintained or approximate proof-of-concept values.
- ENC quilt selection samples a 7×7 grid and draws complete chart GeoJSON layers; it does not yet perform exact per-chart coverage clipping.
- CM93 V2 portrayal has not been validated against the same cells in OpenCPN; one cell header outlier remains under investigation.
- Raster MBTiles proof-of-concept extraction duplicates tile content into static XYZ files rather than proving a direct, indexed, no-copy chart-source workflow.
- No complete ENC update handling, S-63 support, safety-contour configuration or production chart validation is established.

These experiments are useful evidence and regression fixtures, not production support claims.

## 6. Compatibility and support classification

Every format/source must be assigned one of these project statuses:

1. **Validated support** — technical, portrayal, coordinate, lifecycle, licensing and target-hardware validation passed.
2. **Reusable engine/library candidate** — a reusable implementation exists, but integration and/or validation remain incomplete.
3. **Adapter/port candidate** — feasible only with a defined adapter or port; effort and maintenance ownership must be assessed.
4. **Vendor-authorized integration** — depends on an SDK, plugin, permit, account or written vendor authorization.
5. **Experimental** — proof-of-concept only; not a support claim and not for safety-related use.
6. **Unsupported/deferred** — no permitted or viable path has been established.

See [Chart Compatibility Matrix](chart-compatibility-matrix.md). Technical support in OpenCPN does not automatically grant Azimute One rights to use the same chart data, plugins, encryption, or derived formats.

## 7. Licensing and reuse boundary

OpenCPN's repository states that its own code is distributed under GPLv2 or later and that the project also incorporates dependencies under several other licences. Its current source tree builds the chart-related implementation into the OpenCPN application and uses substantial GUI/rendering infrastructure. This is not evidence of a clean, independently reusable chart-engine SDK.

Before reusing any OpenCPN code, libraries, plugins or derived implementation:

- Identify the exact source files/components and their individual licences.
- Review transitive dependencies, build system, native requirements and redistribution obligations.
- Determine whether the intended integration creates a combined/derivative work and what that means for Azimute One distribution.
- Review separately licensed plugins and commercial chart/data terms independently of OpenCPN's core licence.
- Obtain legal review where the distribution model or copyleft obligations are uncertain.

**Project licensing posture (decision recorded 2026-12-30):** the project is willing to distribute Azimute One under GPLv2+ if reusing OpenCPN chart components provides a sufficiently strong technical and maintenance benefit to justify that choice. This is conditional acceptance, not a blanket decision to adopt GPLv2+ now. Phase 0 must compare the actual reuse benefit against integration cost, component/dependency licences, distribution obligations and long-term maintenance. If reuse does not justify the trade-off, retain the option of an independent implementation/library with a more permissive licence. A process boundary may improve technical isolation, but it does not by itself settle copyright or derivative-work questions.

## 8. Phase 0 validation plan

Before choosing the production engine or creating the application skeleton:

1. Compare candidate reuse paths: OpenCPN chart subsystem/components, independent S-57/S-52 libraries, and the current prototype.
2. Build the same test collection in OpenCPN and the Azimute One prototype: overlapping S-57 cells at different scales, a known raster chart, and representative CM93 V2 cells where lawful.
3. Record portrayal differences by object class, symbols, labels, depth contours/areas, soundings, lights, buoyage, hazards, colour scheme and scale visibility. Do not treat a visual screenshot similarity alone as proof of correctness.
4. Replace approximate coverage with metadata extracted from source datasets; test gaps, overlaps, cell boundaries and zoom transitions.
5. Test chart-directory indexing without copying or modifying source data.
6. Measure cold start, initial viewport, pan/zoom latency, memory, CPU/GPU use, cache footprint and sustained operation on Raspberry Pi 5 / ARM64 and x86-64 Linux.
7. Test the chosen rendering bridge for projection/coordinate alignment with MapLibre and operational overlays.
8. Complete a component-by-component licence and chart-data rights review.
9. Record the selected engine, supported first-release formats, rejected alternatives and unresolved limitations in a separate implementation ADR.

Suggested initial benchmark scenarios and acceptance thresholds must be agreed before performance results are used to select an engine.

## 9. References

- OpenCPN chart format support: https://opencpn.org/wiki/dokuwiki/doku.php?id=opencpn:manual_advanced:charts:formats
- OpenCPN chart quilting: https://opencpn.org/wiki/dokuwiki/doku.php?id=opencpn:manual_advanced:charts:quilting
- OpenCPN chart settings and ENC description: https://opencpn.org/wiki/dokuwiki/doku.php?id=opencpn:manual_basic:set_options:charts
- OpenCPN S-57 chart implementation: https://github.com/OpenCPN/OpenCPN/blob/master/gui/src/s57chart.cpp
- OpenCPN S-52 presentation library: https://github.com/OpenCPN/OpenCPN/blob/master/libs/s52plib/src/s52plib.cpp
- OpenCPN CM93 implementation: https://github.com/OpenCPN/OpenCPN/blob/master/gui/src/cm93.cpp
- OpenCPN licence inventory: https://github.com/OpenCPN/OpenCPN/blob/master/LICENSING
- OpenCPN chart engine proof-of-concept in this repository: ../../prototypes/chart-engine/README.md
