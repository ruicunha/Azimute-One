# ADR-0002: Base cartography provider contract and MapLibre boundary

- **Status:** Proposed; pending project review
- **Date:** 2026-12-29
- **Related:** EPIC #80, US #82, ADR-0001
- **Decision owners:** Azimute One project

## Context

ADR-0001 establishes four independent cartography layers and makes OpenWaters Seamap the intended default contextual presentation, subject to written permission. The next decision is how Azimute One can consume this and future base-map sources without coupling the viewport, navigation modules or specialist overlays to a specific provider.

MapLibre is the candidate production viewport technology, but provider-specific style URLs, tile endpoints, source identifiers and service assumptions must not leak into UI or navigation modules. Providers also differ: some expose a complete MapLibre style document, others expose vector or raster tiles, coverage metadata or offline datasets. The application must represent those differences explicitly.

## Proposed decision

Adopt a provider-independent **Base Cartography Provider** contract with these responsibilities:

1. Initialize and dispose provider resources.
2. Expose stable identity, display metadata, provenance, licence/terms references, warnings and required attribution.
3. Declare capabilities (style document, vector tiles, raster tiles, offline data, coverage and data-version metadata).
4. Expose one or more typed map resources.
5. Report availability, degradation, missing coverage and errors.

The provider contract is consumed by an Azimute One-owned provider registry/factory and a dedicated MapLibre adapter. Only the adapter translates normalized resources into MapLibre operations. Providers do not own the viewport, manipulate UI components, supply operational/module overlays or influence positioning/navigation calculations.

A complete MapLibre style document is a valid provider resource; a provider may alternatively expose vector or raster resources for a custom composition. Not all providers must implement all capabilities. Unsupported combinations must be reported explicitly.

**Provider selection is deployment configuration.** OpenWaters Seamap remains the intended default provider/style, subject to ADR-0001's written-permission gate. The configuration must support a different provider or custom composition per deployment without code changes to positioning, navigation or overlay modules. Until written permission is obtained, OpenWaters remains disabled in product configuration.

## Lifecycle and replacement

- Initialize and validate a candidate provider before switching the active composition.
- Stage the new resources through the MapLibre adapter.
- Switch the base composition without resetting viewport state or removing operational/specialist overlays.
- Retain the current composition if candidate initialization or staging fails.
- Dispose the old provider only after successful replacement.
- If no base provider is available, keep the viewport, authoritative chart layer and independent overlays operational and show an explicit contextual-base-unavailable state.

Provider health is informational and must not change GNSS/positioning validity, route calculations, alarm state or chart-provider status.

## Attribution, provenance and coverage

Every provider returns identity, provenance, intended-use warnings and required attribution. Attribution is carried at both provider and resource level so a composed style can report all relevant sources. The UI presents a concise provider/source label and makes full required credits and terms accessible.

Coverage, data version and freshness are optional capabilities. Unknown values remain unknown; they must never be guessed. A reachable style endpoint is not proof of complete tile coverage.

## Error model

Normalize provider failures into configuration/authorization, unavailable, degraded/partial, missing coverage, unsupported capability/resource, timeout/cancelled and unknown categories. Preserve actionable diagnostics for logs while showing concise user-facing state. Apply bounded retries and backoff; never let tile request failures create a retry storm.

## Testing decision

Use deterministic fake providers and a fake MapLibre adapter to test lifecycle, capability/resource consistency, attribution propagation, coverage reporting, cancellation, provider replacement rollback and isolation from navigation state. Tests must not depend on live endpoints.

The implementation contract and acceptance tests are documented in [Base Cartography Provider Contract](base-cartography-provider-contract.md). The reference TypeScript definitions are illustrative until Phase 0 permits implementation; no application skeleton is authorized by this ADR.

## Consequences

### Positive
- New base providers can be added or replaced without changing positioning/navigation modules.
- Seamap's complete style and other providers' individual tile sources can be supported through one contract.
- Provider failures remain isolated from authoritative charts and operational overlays.
- Attribution, provenance, intended-use warnings and coverage become first-class UI data.
- Contract tests are deterministic and do not require live services.

### Trade-offs
- The adapter must handle multiple resource types and provider capabilities.
- Provider switching needs staged validation and rollback semantics.
- The UI must communicate missing contextual coverage without confusing it with chart coverage.
- Exact cache/offline and redistribution rights remain governed by provider-specific review, not by this contract.

## Alternatives considered

1. **Embed provider URLs directly in MapLibre configuration.** Rejected: creates provider coupling in UI/config and makes replacement/error handling inconsistent.
2. **Require every provider to return one MapLibre style URL.** Rejected: excludes providers that expose independent raster/vector resources and makes custom compositions unnecessarily rigid.
3. **Let providers instantiate or control the map viewport.** Rejected: duplicates viewport state and risks overlays being coupled to one provider.
4. **Treat base map and chart providers as one interface.** Rejected: their intended use, portrayal, licensing and safety responsibilities differ.

## Follow-up

- Implement typed provider interfaces, registry and MapLibre adapter only after Phase 0 authorizes the workspace.
- Implement deterministic fake-provider contract tests before connecting any live provider.
- Keep OpenWaters disabled until the ADR-0001 permission gate is cleared.
- Continue with offline rights/packaging in US #84 and independent chart-provider boundary in US #85.

## References

- [ADR-0001 — Layered cartography and OpenWaters boundary](0001-layered-cartography-and-openwaters-boundary.md)
- [Base Cartography Provider Contract](base-cartography-provider-contract.md)
- [MapLibre Style Specification](https://maplibre.org/maplibre-style-spec/)
