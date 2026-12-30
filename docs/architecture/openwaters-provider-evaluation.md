# OpenWaters Seamap / Seascape provider evaluation

**Status:** Phase 0 technical and licensing assessment; OpenWaters selected for contextual use during the open-source, non-commercial development phase  
**Date:** 2026-12-30  
**Related:** US #81, US #82, US #83; ADR-0001 and ADR-0002

## 1. Executive outcome

OpenWaters is a technically plausible **contextual base-cartography candidate** for the MapLibre viewport. Its published Seamap style is directly consumable as a MapLibre style document, and its documentation also describes independently addressable seamark and Seascape resources for custom composition.

**Project decision (2026-12-30):** Azimute One will use OpenWaters Seamap/Seascape as contextual cartography while the project remains open source and non-commercial. The project accepts the provider's published terms and its explicit not-for-navigation disclaimer for this contextual role. The previous prerequisite to obtain a separate written permission before any hosted-service use is removed for this phase. This decision does not reclassify OpenWaters data as authoritative chart data and does not relax any safety boundary, attribution, User-Agent, rate-limit, service-use or dataset-licence requirement. Commercial use, offline packaging and redistribution remain subject to separate review and any required plan/permissions.

No live tile/style endpoint was queried for this assessment. The technical assessment below is based on the provider's published documentation. No application code, MapLibre integration, performance test, or runtime validation is included.

## 2. Published technical interface

### Seamap — composed style

The published MapLibre style endpoint is:

- `https://tiles.openwaters.io/seamap/style.json`

The Seamap page describes this as a complete style carrying the base map, bathymetry and nautical symbology together. Its documented source components include:

- OpenStreetMap: seamarks, coastline and waterways.
- Seascape: depth shading, contours and soundings.
- VersaTiles: base map and glyphs.
- Mapterhorn: land relief.
- `quantenschaum/mapping`: chart-symbol artwork.

The page also documents a standalone seamark vector-tile endpoint (`tiles.json`) for custom composition. The complete style is the simpler candidate for a first contextual baseline; independent resources are an alternative where Azimute One needs to own the full layer composition and portrayal.

### Seascape — independent bathymetry resources

Seascape publishes:
- A Terrarium-encoded raster DEM for depth shading, hillshade and 3D terrain.
- Vector tiles for contours, spot soundings and drying areas.
- TileJSON endpoints and a prebuilt MapLibre-compatible style.

The current product page describes a mosaic of 34 source datasets, with global coverage around 450 m resolution at zoom 8 and regional detail down to approximately 8 m at zoom 14 where available. These are advertised maxima/coverage characteristics, not a guarantee of resolution at a given Azimute One location.

### Fit with the Azimute One provider contract

- A complete MapLibre style document is an atomic resource. Azimute One controls whether and where it is used; the provider's internal style ordering and styling remain opaque.
- If Azimute One selects independent vector/raster resources, Azimute One owns their styling and composition. Provider-supplied semantic metadata must be consumed where available; unknown schema must remain unknown rather than being inferred.
- Seamap/Seascape must remain in the contextual base-map layer. They must not be promoted into the authoritative navigational-chart provider or used by navigation calculations, hazard/alarm logic, safety contours, under-keel clearance, route decisions or position fixing.
- The provider boundary must preserve attribution, source metadata, coverage, availability and errors without coupling MapLibre or navigation services to OpenWaters-specific URLs.

## 3. Safety and data limitations

OpenWaters' published documentation makes the following limitations explicit:

- Seamarks are sourced from crowd-sourced OpenStreetMap data and may be missing, outdated or incorrect; they are not reviewed by a hydrographic authority.
- Seascape depths are not generally reduced to chart datum and do not account for tides or water level.
- Bathymetry is merged/interpolated from sources of different age, resolution and datum, then smoothed for tiling.
- Gridded bathymetry omits hazards such as rocks, wrecks and obstructions that may appear on official charts.
- The hosted service may be unavailable, may change or close, and is supplied without a general accuracy/completeness warranty or uptime commitment.

These limitations are compatible only with a clearly identified contextual presentation that supplements, and never replaces or influences, official navigational charts and independently validated onboard instruments.

## 4. Terms, licensing and attribution

The following distinctions must remain explicit; service terms, code licences and underlying dataset licences are separate:

| Item | Published position | Azimute One consequence |
|---|---|---|
| Hosted service use | Terms effective 2026-12-18: free for non-commercial use within published limits; commercial use requires a paid plan, qualifying contributor access or permission. A product under development is treated as non-commercial until it earns revenue, subject to all other terms. | Re-check the service plan before any revenue-generating distribution or commercial deployment. This does not grant data redistribution rights. |
| API identification | Software requests must send a User-Agent identifying the app, version and a way to contact its author. | Any future server-side provider adapter must implement and test this requirement. |
| Attribution | Credit must be shown wherever service data is shown, including maps, screenshots and published work. | Attribution must be visible in the chart viewport and retained in exports/screenshots where applicable. Use the exact service- and source-specific notices. |
| Seamap tile compilation | Current Seamap page states ODbL because the tiles contain OpenStreetMap features; it also lists underlying sources and their own terms. | Review every underlying source before redistribution or offline packaging. A derived published database may carry ODbL obligations. |
| Seamap style/code | The page identifies the published `@openwaters/seamap` style package as MIT, except chart symbols adapted from another project and used with permission; the build pipeline is GPL-3.0. | Do not assume the hosted tile licence, style-package licence and build-pipeline licence are interchangeable. Review exact artefacts before bundling code or data. |
| Seascape tile compilation | Current product page states ODbL for the tile compilation and requires both Open Waters and OpenStreetMap attribution, plus source-specific notices. | Treat hosted tile data as ODbL and retain all source-specific restrictions/credits. |
| Seascape code | The page identifies the build pipeline as BSD-3-Clause. | This code licence does not change the hosted tile or underlying dataset licences. |
| Offline redistribution | The service terms do not themselves grant a general right to download, cache indefinitely, package or redistribute every underlying dataset. Some listed sources impose additional conditions, including restrictions on resale or navigation-related products. | No offline bundle, mirroring, prefetch archive or redistribution until the exact artefacts and all source licences are reviewed and permitted. |

**Published licence discrepancy to resolve:** the Seascape 0.1.0 release announcement described its tiles as CC BY 4.0, while the current Seascape product page describes the hosted tile compilation as ODbL. The current service page is the operative published guidance for hosted access, but this discrepancy must be clarified against the exact release/artifact before any offline packaging or redistribution decision. Do not silently assume the more permissive licence.

The source list is versioned/updated independently from the hosted service. Preserve the dataset/version and source-attribution manifest associated with any approved artifact.

## 5. Project decision and remaining conditions

**Decision (2026-12-30): APPROVED FOR CONTEXTUAL USE DURING THE OPEN-SOURCE, NON-COMMERCIAL PHASE.** Azimute One accepts the published not-for-navigation disclaimer for this strictly contextual use. A separate written permission is not a prerequisite for this phase.

The decision is deliberately limited:

1. Seamap/Seascape may provide contextual visual information in the chart viewport; they are not authoritative navigational charts.
2. They must not be used by route calculation, hazard detection, safety contours, under-keel clearance, position fixing, alarm evaluation or any other navigation/safety decision.
3. Published Terms of Use continue to apply, including service limits, User-Agent identification, attribution and restrictions on service use.
4. The commercial-use position must be reassessed before the project earns revenue or is used for paid/client work.
5. Offline packaging, tile extraction, mirroring, local hosting and redistribution are not approved by this decision. They require a separate review of the exact artefact/version and every underlying dataset licence, including any source-specific restrictions.
6. The provider must remain replaceable through the Azimute One provider contract; no OpenWaters-specific dependency may leak into navigation services or unrelated application components.

Open Waters' contact page says an email response does not change its not-for-navigation statement. We are not seeking to override that statement: we accept it and constrain the use accordingly. If a future commercial model or different use requires an exception, it must be addressed through the applicable formal agreement or authoritative terms change before that use begins.

## 6. Proposed technical evaluation plan

Implementation and technical validation may proceed within the accepted contextual-only boundary and published terms:

1. Pin exact Seamap/Seascape style and TileJSON versions; capture their source, attribution, zoom, bounds and licence metadata.
2. Implement the provider behind the US #82 contract, with no OpenWaters-specific assumptions in the MapLibre adapter or navigation services.
3. Start with the complete Seamap style as the baseline. Compare it with an Azimute One-owned composition using independent Seamap seamark and Seascape resources only if that comparison has a clear product benefit.
4. Implement visible attribution, source notices, clear contextual/non-authoritative identification, and a fallback state for network failure or missing coverage.
5. Test request identification, rate limits, CORS/browser behaviour, tile errors, style/resource failure, reconnects and offline transitions.
6. Measure cold load, pan/zoom latency, memory, CPU/GPU use, cache/storage footprint and network consumption on Raspberry Pi 5 / ARM64 and one x86-64 Linux system.
7. Test at representative coastal/offshore locations, including coverage gaps and zoom levels. Record measurements rather than treating advertised maximum zoom/resolution as a performance result.
8. Keep offline packaging as a separate approval decision, requiring exact source/licence review and atomic update/integrity behaviour.

## 7. US #83 acceptance-criteria status

| Acceptance criterion | Assessment |
|---|---|
| Working provider implementation renders approved OpenWaters content | **Not done — runtime implementation remains subject to the Phase 0 implementation gate; no separate written-permission blocker for the current non-commercial contextual use.** |
| Chosen style/layers documented as contextual | **Partially addressed — candidate resources and limitations documented; final choice remains conditional.** |
| Attribution visible in application | **Not done — requirements identified; no application UI exists.** |
| Graceful tile errors, missing coverage and unavailable service | **Specified as evaluation requirements; not implemented or tested.** |
| ARM64 and x86-64 performance measured | **Not done — no live service requests or runtime tests performed.** |
| Contextual-use boundary and published restrictions documented | **Addressed by project decision; published not-for-navigation restrictions and all other terms remain applicable.** |

## 8. Decision

Use OpenWaters Seamap as the default contextual base-map presentation and Seascape as its bathymetry component (also independently usable in a custom composition) during the open-source, non-commercial development phase. Proceed with provider integration and validation when permitted by the Phase 0 implementation plan. Preserve the provider-independent contract and deployment override so OpenWaters can be replaced later. The explicit “not for navigation” terms are accepted for this contextual role: OpenWaters must never feed authoritative chart portrayal, route calculations, hazard/safety logic, alarms, position fixing or other navigation decisions.

If permission is refused or cannot be obtained, US #83 must record that outcome and select a permitted alternative provider rather than bypassing the restriction.
