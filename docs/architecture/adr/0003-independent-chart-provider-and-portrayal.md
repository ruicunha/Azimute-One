# ADR-0003: Independent navigational-chart provider and portrayal boundary

- **Status:** Proposed; requires Phase 0 feasibility and licensing evidence
- **Date:** 2026-12-30
- **Related:** EPIC #80, US #85, ADR-0001, ADR-0002

## Context

Azimute One separates contextual base cartography from authoritative navigational charts. ADR-0002 defines the base-map provider contract and MapLibre boundary, but that contract intentionally does not define chart dataset lifecycle, chart formats, S-52 portrayal, chart quilting or chart-specific licensing.

The repository already contains an isolated chart-engine proof of concept: S-57 parsing/rendering, approximate ENC quilt selection, CM93 V2 inventory/experimental decoding and quilting, and an MBTiles raster display path. The prototype is useful feasibility evidence but its README records important limitations. It is not a production chart engine and must not be promoted into the application runtime without Phase 0 validation.

OpenCPN is the primary compatibility reference. Its documentation lists support for S-57/S-52, S-63 through a plugin/permit workflow, BSB/KAP raster charts, MBTiles and CM93 V2, with other proprietary formats restricted or unsupported. Its implementation includes chart database, chart classes, quilting, S-57 portrayal and a separate S-52 presentation library. The source is not a clean standalone SDK: the main project is GPLv2+ and includes components under multiple licences.

## Decision

**Licensing posture agreed 2026-12-30:** the project accepts GPLv2+ distribution if, and only if, reuse of OpenCPN chart components is shown to justify the technical and maintenance trade-off. This does not commit the project to GPLv2+ before the component-level review or prove that every OpenCPN dependency is GPL-compatible. If the reuse case is not compelling, a permissively licensed independent engine/library remains eligible.

Adopt an Azimute One-owned **Navigational Chart Provider and Portrayal boundary**, separate from the Base Cartography Provider.

1. The chart catalogue/source manager references user-selected chart directories and preserves original chart data; it must avoid unnecessary copying or conversion.
2. Format adapters detect, inspect, open and close chart datasets, exposing validated metadata, exact coverage, scale, projection/datum and update/edition information where available.
3. A chart portrayal engine owns format-specific decoding and portrayal. S-57 support requires an appropriate S-52 portrayal implementation; raw vector rendering is not sufficient.
4. Azimute One owns chart selection, catalogue lifecycle, composition policy, viewport state, operational overlays and user-facing status.
5. The chart engine owns the correctness of its format-specific portrayal and must expose warnings and unsupported content.
6. MapLibre remains a candidate viewport/composition component, not the authoritative chart engine. The rendering bridge (native canvas, synchronized raster/texture layer, dedicated process or another proven method) remains undecided until projection, alignment and performance are tested.
7. Chart selection/quilt behaviour must use actual chart coverage and metadata, not fixed viewport sampling or approximate bounding boxes. Selected chart portrayal must be clipped/masked to assigned coverage to prevent duplicated overlap.
8. Chart format support is classified as validated, reusable-engine candidate, adapter/port candidate, vendor-authorized, experimental or unsupported/deferred. Upstream OpenCPN support is evidence, not an Azimute One support claim.
9. Reuse of OpenCPN code/plugins is evaluated component by component for licence, dependencies, native build requirements, distribution obligations and maintainability. A process boundary is not presumed to resolve derivative-work obligations.
10. No production engine is selected and no application skeleton/runtime integration is authorized by this ADR. Phase 0 must first produce a working proof of concept on Raspberry Pi 5/ARM64 and x86-64, a compatibility matrix, benchmark evidence and licensing review.

## Consequences

- GPLv2+ is an acceptable project-level outcome when justified by substantial reuse of mature OpenCPN chart capabilities; it is not an automatic choice or a reason to reuse unsuitable components.

### Positive
- Base-map changes cannot destabilize chart dataset handling or portrayal.
- The project can reuse existing chart directories without copying large collections.
- Format support claims become evidence-based and distinguish decoding from correct portrayal.
- OpenCPN can guide architecture and validation without forcing the entire OpenCPN UI/runtime into Azimute One.
- The current prototype remains useful and isolated while engine options are evaluated.

### Trade-offs and open questions
- A dedicated chart integration bridge must synchronize projection, viewport and display scale with the contextual map.
- Full S-52 portrayal and correct chart quilting are substantial capabilities; a partial GeoJSON implementation is not a substitute.
- Reusing OpenCPN components may constrain the distribution model due to GPL and mixed dependency licences.
- S-63, oeSENC/oeRNC, CM93 and other proprietary formats require individual vendor/data rights review.
- Performance and rendering-surface decisions remain open until tested on both target architectures.

## Alternatives considered

1. **Treat MapLibre as the chart engine and style decoded S-57 GeoJSON directly.** Rejected: MapLibre does not supply S-57/S-52 chart decoding and portrayal semantics; raw feature styling is not a standards-compliant S-52 implementation.
2. **Embed the complete OpenCPN application/UI.** Deferred/rejected as the default direction: it would duplicate the product UI and tightly couple Azimute One to OpenCPN's GUI/runtime. Reuse of individual components remains under investigation.
3. **Reuse OpenCPN chart components behind a narrow adapter.** Preferred feasibility candidate, not yet selected: it may provide mature chart decoding/portrayal/quilt behaviour, but integration boundaries, licences, dependencies and ARM64 support need proof.
4. **Continue with the custom prototype as production engine.** Deferred: it has useful S-57 and CM93 experiments but incomplete portrayal, approximate ENC quilting and no full format validation.
5. **Implement a new chart engine from scratch.** Rejected for now: high scope and safety/maintenance burden before mature alternatives have been assessed.

## Follow-up

- Complete the format/source inventory in [Chart Compatibility Matrix](../chart-compatibility-matrix.md).
- Complete the chart provider and portrayal contract in [Navigational Chart Provider and Portrayal Boundary](../navigational-chart-provider-contract.md).
- Compare OpenCPN reuse, independent libraries and current prototype using the same datasets.
- Agree benchmark thresholds before measuring Raspberry Pi 5 and x86-64.
- Record a separate ADR selecting the first production engine and rendering bridge only after Phase 0 exit criteria are met.
- Keep the existing chart prototype isolated; do not create the application skeleton before Phase 0 approval.

## References

- [OpenCPN chart formats](https://opencpn.org/wiki/dokuwiki/doku.php?id=opencpn:manual_advanced:charts:formats)
- [OpenCPN chart quilting](https://opencpn.org/wiki/dokuwiki/doku.php?id=opencpn:manual_advanced:charts:quilting)
- [OpenCPN source repository](https://github.com/OpenCPN/OpenCPN)
- [OpenCPN licence inventory](https://github.com/OpenCPN/OpenCPN/blob/master/LICENSING)
