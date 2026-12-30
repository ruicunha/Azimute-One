# ADR-0004: Online-first cartography with route-aware offline packages

- **Status:** Accepted by project decision (2026-12-30); implementation pending
- **Date:** 2026-12-30
- **Related:** EPIC #80, US #83, US #84, ADR-0001, ADR-0002
- **Decision owners:** Azimute One project

## Context

Azimute One is expected to operate both with reliable Internet access and in areas where connectivity may be unavailable for extended periods. The default user experience should use current online contextual cartography without requiring users to manage downloads for ordinary use. At the same time, a planned passage must remain usable when the vessel leaves network coverage.

Downloading a complete global cartography dataset to every installation is wasteful and may be incompatible with provider terms or source-data licences. Browser HTTP caches alone do not provide a dependable, inspectable or portable offline chart package. The solution must support selective preparation, persistent local storage, explicit coverage reporting and provider independence.

This decision concerns contextual/base cartography resources. It does not change the separate authoritative navigational-chart architecture or permit contextual data to be used for navigation or safety decisions.

## Decision

Adopt an **online-first, route-aware offline preparation** model.

1. **Normal operation is online-first.** When no prepared offline trip is active, the resource resolver requests contextual cartography from the configured online provider (OpenWaters Seamap by default under ADR-0001), using the local gateway where required. A persistent cache may satisfy eligible requests, subject to cache policy and provider rights, but ordinary use must not require a pre-downloaded regional package.
2. **Trip planning can prepare offline coverage.** When a user plans a trip, Azimute One can calculate and offer a regional offline package covering the planned route and relevant areas. Preparation is explicit and reports estimated storage, data sources, zoom/detail coverage, limitations and any resources that cannot legally or technically be packaged.
3. **Download/generate only what is needed.** The package area is derived from the route geometry plus a configurable corridor margin. It also includes explicitly selected destinations, departure/arrival areas, alternate ports, anchorages, refuges and other user-selected points/areas. It must not be restricted to the route centreline. The package builder selects only required resources and zoom ranges, reuses resources already present in local storage and avoids duplicate downloads across packages.
4. **Use tiered zoom/detail policies.** The package defines coverage at different zoom levels: broad coverage for the full route, intermediate detail along the corridor, and higher detail around coastlines, ports, anchorages and selected alternatives. Exact zoom ranges and corridor widths are configuration/policy, not hard-coded universal constants. The UI must show the actual prepared coverage and resolution limits.
5. **Use local data deterministically when a prepared trip is active.** For resources covered by the active trip package, the resolver prefers the validated local package so the planned trip does not depend on network availability or request timing. If a required resource is absent locally, it may be fetched online when connectivity exists; otherwise the resolver reports missing offline coverage explicitly. Outside an active prepared-trip context, online-first remains the default.
6. **Keep provider and storage formats independent.** Offline packages are provider/resource bundles described by an Azimute One manifest, not an OpenWaters-specific feature. PMTiles is a preferred packaging/serving option where the source data and licence permit it; it is not assumed that every hosted XYZ endpoint can be converted or redistributed as PMTiles. Raster, vector, style, sprite, glyph and other dependent resources must be included or resolved locally as required for a complete MapLibre composition.
7. **Separate package storage from transient cache.** The package manager owns durable, versioned offline packages and their lifecycle. The cache is a separate, evictable performance mechanism. Cache presence alone must never be reported as guaranteed offline coverage.
8. **Preserve provenance, licensing and freshness.** Each package must carry a manifest describing provider and dataset identity, versions/compilation dates where available, generation/download time, geographic coverage, zoom ranges, resource inventory, attribution, licence references and restrictions, checksums and package format version. Packages must be validated before activation. Stale packages remain identifiable and may remain available, but their age must be visible; they must not be silently represented as current.
9. **Enforce rights before packaging.** Technical ability to download, extract, cache, mirror or serve data does not grant those rights. Before packaging or redistributing any provider artefact, verify the exact artefact/version licence and all underlying dataset terms. Where rights are unclear or prohibit offline packaging/redistribution, do not include that resource; report the limitation and use another appropriately licensed source. OpenWaters online access under ADR-0001 does not itself grant offline packaging or redistribution rights.
10. **Keep contextual cartography non-authoritative.** OpenWaters Seamap/Seascape and any derived offline package remain contextual-only and not for navigation. They must never be used for route calculation, hazard detection, safety contours, under-keel clearance, position fixing, alarm evaluation or other safety-related decisions. Offline availability does not improve the source data's accuracy, datum, completeness or authority.

## Logical components

The architecture separates three responsibilities:

- **Chart Resource Resolver** — resolves each normalized map resource to the active local package, eligible cache or online provider according to the policy above. It reports source, availability, errors and coverage without changing navigation state.
- **Offline Package Manager** — derives required coverage from a trip plan, inventories resources, estimates package size, downloads or builds permitted resources, resumes/interprets partial work, validates packages, and manages installation, activation, update and removal.
- **Chart Storage** — stores immutable/versioned package artefacts and manifests, plus a separate evictable cache. It exposes local resources through the local cartography service.

The online gateway remains the online transport boundary (including the OpenWaters-required User-Agent). It is not the offline package manager and is not required to serve an already installed local package.

The MapLibre integration must use Azimute One resource resolution/adapter boundaries. Provider style documents remain atomic resources as specified by ADR-0002; do not rewrite an OpenWaters style JSON to make it work offline. All referenced resources (including TileJSON, tiles, sprites and glyphs, where applicable) must be accounted for and served locally when the package claims complete offline coverage.

## Package preparation lifecycle

1. Read the planned route and selected points/areas.
2. Build a configurable route corridor and union it with selected destination, alternate and refuge areas.
3. Determine required resource types and tiered zoom ranges from the active contextual composition and package policy.
4. Inspect existing packages and local storage; reuse matching, valid resources.
5. Check provider capabilities, coverage and exact licence/redistribution eligibility before fetching or generating resources.
6. Estimate download/build size and show the user the proposed coverage and exclusions.
7. Download or generate only eligible missing resources; support resumable preparation where practical.
8. Validate checksums, resource completeness, style dependencies, manifest, attribution and coverage.
9. Activate the package for the planned trip only after successful validation; preserve the previous usable package on failure.
10. Report package version, age, coverage, zoom/detail limits, exclusions and available storage to the user.

A package may be assembled from multiple providers/resources. Provider/resource identity and licensing obligations must remain distinguishable in the manifest and UI.

## Offline behaviour and status

The UI must distinguish at least:

- online resource available;
- resource served from a prepared offline package;
- resource served from transient cache (not guaranteed offline);
- partial package coverage;
- resource missing from offline package;
- package stale/outdated;
- package invalid or incompatible;
- provider or network unavailable.

A prepared package's coverage is explicit and bounded. The application must not infer coverage from a provider being reachable, a style loading successfully, a cache hit or a route line alone. If the vessel/viewport moves outside prepared coverage while offline, show the missing coverage state rather than implying that the map is complete.

Dynamic information such as AIS, weather, tide predictions and other live services cannot be made current by storing old responses. Any retained last-known values must show their observation/issue time and stale status; they must not be represented as live data or used to make unsupported safety claims.

## Deployment implications

The same package and resolver model must work on the Proxmox integration VM and the Raspberry Pi 5 onboard deployment. Cartographic package generation can run on a more capable build host/CI when appropriate; the Pi should normally consume and serve prebuilt packages rather than run heavyweight global/regional data pipelines. The onboard deployment serves installed resources locally and must not require Internet access to render a package that has been validated and activated.

The online gateway and local cartography service are separate deployment components. The reverse proxy may expose them through the same origin/path structure, but an online provider outage must not prevent local package resources from being served.

## Consequences

### Positive
- Normal operation uses online data without mandatory large downloads.
- Planned trips can be prepared for known connectivity gaps with a bounded, inspectable data package.
- Storage and bandwidth are used according to route, alternatives and required detail rather than global coverage.
- The same offline package can be reused across trips and deployments where compatible.
- Provider changes do not require redesigning package lifecycle or local storage.
- Offline readiness, provenance, age and limitations become explicit and testable.

### Trade-offs
- Route geometry, margins, alternatives and zoom tiers need a clear policy and UI.
- Complete offline support requires accounting for every dependent style resource, not just visible tile layers.
- Different providers expose different download/build capabilities and licence restrictions.
- Package preparation, validation, versioning, storage quotas and stale-data communication add implementation complexity.
- Some contextual resources may remain online-only where their licences or source capabilities do not permit packaging.

## Alternatives considered

1. **Always use online services and rely on browser cache.** Rejected: cache eviction and resource completeness are not controllable enough to guarantee planned offline coverage.
2. **Download the entire world or entire provider dataset to every device.** Rejected: wasteful in storage/bandwidth and potentially incompatible with source licences.
3. **Use only a fixed-radius download around the current vessel position.** Rejected: it does not prepare the full planned route or alternatives and requires connectivity while moving.
4. **Make the offline package manager specific to OpenWaters.** Rejected: package preparation and storage must remain reusable with other appropriately licensed providers.
5. **Treat transient cache as an offline package.** Rejected: cache is evictable and does not provide a validated coverage contract or provenance manifest.

## Follow-up

- Define package manifest schema, resource inventory and coverage semantics before implementation.
- Evaluate PMTiles extraction and local serving for compatible sources; separately assess raster, vector and non-tile style dependencies.
- Complete the exact OpenWaters artefact and underlying-source licence review before enabling OpenWaters-derived offline packages.
- Define route-corridor, alternate/refuge selection and tiered zoom policies with user-visible size/coverage estimates.
- Add deterministic tests for resource resolution, local/online precedence, partial coverage, interrupted preparation, validation, package reuse, stale data and provider/licence exclusions.
- Keep the implementation behind the existing Phase 0/workspace authorization gates; this ADR records direction and does not authorize a full application skeleton or premature production implementation.

## References

- [ADR-0001 — Layered cartography and OpenWaters boundary](0001-layered-cartography-and-openwaters-boundary.md)
- [ADR-0002 — Base cartography provider contract and MapLibre boundary](0002-base-cartography-provider-contract.md)
- [OpenWaters Terms of Use](https://openwaters.io/terms/)
- [OpenWaters Seamap](https://openwaters.io/charts/seamap/)
- [OpenWaters Seascape](https://openwaters.io/charts/seascape/)
- [PMTiles specification and tooling](https://github.com/protomaps/PMTiles)
