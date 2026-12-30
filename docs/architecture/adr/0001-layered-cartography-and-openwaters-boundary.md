# ADR-0001: Layered cartography and OpenWaters boundary

- **Status:** Proposed; intended default provider and non-commercial contextual use agreed by project decision (2026-12-30)
- **Date:** 2026-12-29
- **Related:** EPIC #80, US #81
- **Decision owners:** Azimute One project

## Context

Azimute One needs a coherent chart-centred display, but its cartographic inputs have different purposes, quality guarantees, licensing and update models. A single MapLibre style or data provider must not blur the distinction between contextual seascape, authoritative chart data and application-owned navigation information.

OpenWaters Seamap and Seascape are attractive MapLibre-compatible sources. Seamap is the composed MapLibre nautical-context presentation, bringing together Seascape bathymetry with land/base-map content and nautical-context features such as seamarks, lights and buoys. Seascape is the bathymetry product and can also be consumed independently in a custom composition. Their official product pages and hosted-service terms explicitly disclaim navigational use. Their data is assembled from sources with differing quality and licensing; Seamap seamarks are crowd-sourced, while Seascape bathymetry is not generally reduced to chart datum or tide-corrected and omits hazards that official charts may contain.

## Proposed decision

Azimute One should use a layered, provider-independent cartography architecture:

1. **Contextual base seascape** — land, coastline and general marine context.
2. **Authoritative navigational charts** — independent chart datasets and format-appropriate portrayal.
3. **Azimute One operational overlays** — vessel position, routes, waypoints, tracks, AIS, instruments and alarms.
4. **Specialist module overlays** — module-supplied visualizations, including possible Azimute Polaris position lines/observations, rendered by the Azimute One map.

Azimute One owns the production map viewport and layer composition. Providers and specialist modules supply data through contracts; they do not instantiate competing production maps.

OpenWaters Seamap is the **intended default contextual cartography provider and baseline map presentation** for Azimute One. The default deployment configuration should select the Seamap style. Seascape remains independently usable as the bathymetry product/layer when a deployment needs a custom composition. Each deployment may override the base provider, replace supported component layers, or use a custom style; authoritative navigational chart providers are selected independently per deployment. During the open-source, non-commercial development phase, Azimute One will use OpenWaters for this display-only, non-authoritative contextual role, accepting the provider's published terms and not-for-navigation disclaimer. A separate written clarification is not a prerequisite for this phase. This decision does not grant commercial-use rights or offline/redistribution rights beyond the published terms and applicable dataset licences; those must be reassessed before the project earns revenue or packages/redistributes data. In all cases, OpenWaters is explicitly excluded from the authoritative chart layer and from all navigation or safety-related calculations. It must not be used for route calculation, hazard detection, safety contours, under-keel clearance, position fixing or alarm evaluation. Any display must clearly identify the data as contextual and not for navigation.

The navigation core, authoritative chart provider and operational overlays must continue to function if OpenWaters is unavailable or removed. The provider boundary must permit replacement by another appropriately licensed base-map source.

## OpenWaters terms and licence findings

The assessment on 2026-12-29 found:

- The Open Waters Terms of Use are effective 2026-12-18 and state that nothing published is for navigation and must not be relied on for vessel, person or property safety.
- Hosted API use is free for non-commercial use within published limits. Commercial use requires a paid plan, qualifying contributor access or permission. A product being built is treated as non-commercial until it earns revenue, subject to the other terms and dataset licences.
- Software API requests must identify the application with the required User-Agent. Browser pages do not require this.
- Attribution must be displayed wherever service data is shown.
- Hosted services carry no uptime commitment unless separately agreed in writing.
- The Seamap and Seascape product pages identify ODbL for the published tile compilations and require attribution; underlying sources retain their own licences and conditions.
- Offline use and redistribution require separate review of the exact archive/artifact and every underlying source. Do not assume hosted access grants rights to cache, bundle or redistribute.
- Published Seamap project material has shown differing descriptions of tile licensing. The exact licence for the artefact/version intended for use must be confirmed before redistribution.

These findings are an architecture gate, not legal advice or a substitute for written permission where the intended use requires it.

## Consequences

### Positive

- Contextual map styling can evolve independently of chart-engine selection.
- OpenCPN-compatible chart work remains independent from the base map.
- Modules such as Azimute Polaris can contribute overlays without owning the map.
- A provider outage or licensing change cannot disable the authoritative chart/navigation architecture.
- The architecture makes provenance, attribution and limitations explicit.

### Negative / trade-offs

- Layer composition and data provenance need explicit contracts and UI treatment.
- Users may see differences between contextual base data and authoritative chart data; the UI must not imply that discrepancies are resolved automatically.
- Offline packaging may require a separate provider or locally generated dataset.
- OpenWaters commercial-use, source-licence and redistribution conditions may make it unsuitable for a future revenue-generating product without a plan or permission; the project must reassess before crossing that boundary.

## Provider contract requirements

Each provider should expose, as applicable:

- Provider identity and version.
- Data source/provenance and coverage.
- Licence and attribution text/links.
- Intended-use restrictions and warnings.
- Online/offline capabilities and update/version information.
- Availability, errors and data freshness where meaningful.

The base-map provider contract must not expose contextual features as authoritative chart objects. The chart provider must preserve chart dataset identity, compilation/update metadata and portrayal limitations. Operational and module overlays must be separately identifiable and removable.

## Alternatives considered

1. **Treat Seamap as an authoritative chart layer.** Rejected: OpenWaters explicitly says it is not for navigation; Seamap is based partly on crowd-sourced seamarks and non-chart-datum bathymetry. Seamap remains the default contextual composition, separate from authoritative chart providers.
2. **Use Seascape bathymetry as a safety-depth source.** Rejected: depths may be approximate, use differing datums, are not generally tide-corrected and omit charted hazards.
3. **Couple the entire map to one provider/style.** Rejected: this would couple chart support, offline availability and navigation overlays to one source's terms and uptime.
4. **Build a proprietary base-map renderer immediately.** Deferred: unnecessary before provider-independent contracts and feasibility evidence exist.

## Follow-up

- Implement the base-cartography provider contract in US #82, with OpenWaters Seamap as the default selection and per-deployment overrides.
- Implement and validate OpenWaters within the contextual-only boundary in US #83; confirm any unresolved licence/terms questions before commercial use or offline packaging/redistribution.
- Define offline packaging and source rights in US #84, following ADR-0004's online-first, route-aware offline package decision.
- Define the independent navigational-chart provider boundary in US #85.
- Keep chart-engine and format feasibility work under the existing Phase 0 gate.


## References

- [Open Waters Terms of Use](https://openwaters.io/terms/) — effective 2026-12-18; hosted-service, commercial-use, User-Agent, attribution and navigation restrictions.
- [Open Waters Seamap](https://openwaters.io/charts/seamap/) — intended-use warning, source composition, MapLibre integration and published tile licence.
- [Open Waters Seascape](https://openwaters.io/charts/seascape/) — bathymetry limitations, source inventory and published tile licence.
- [Open Waters Seamap repository](https://github.com/openwatersio/seamap) — project-level documentation; reconcile its tile licence statements with the official service page before redistribution.
