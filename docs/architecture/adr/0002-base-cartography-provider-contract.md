# ADR-0002: Base cartography provider contract and MapLibre boundary

- **Status:** Proposed; pending project review
- **Date:** 2026-12-29
- **Related:** EPIC #80, US #82, ADR-0001
- **Decision owners:** Azimute One project

## Context

ADR-0001 establishes four independent cartography layers and makes OpenWaters Seamap the intended default contextual presentation, subject to written permission. Azimute One must consume this and future base-map sources without coupling the viewport, navigation modules or specialist overlays to a specific provider.

MapLibre is the candidate production viewport technology. Provider-specific style URLs, tile endpoints, source identifiers and service assumptions must not leak into UI or navigation modules. Providers differ: some expose a complete MapLibre style document, others expose vector or raster tiles, coverage metadata or offline datasets. The architecture must represent those differences explicitly and permit resources from multiple providers to be combined.

## Decision

Adopt a provider-independent **Base Cartography Provider** contract with these responsibilities:

1. Initialize and dispose provider-owned resources.
2. Expose stable identity, display metadata, provenance, licence/terms references, warnings and required attribution.
3. Declare capabilities for style documents, vector/raster tiles, offline data, coverage and data-version metadata.
4. Expose one or more typed map resources.
5. Report provider availability and resource/coverage information.
6. Expose semantic data metadata for independent resources where available, without presentation instructions.

The contract is consumed by an Azimute One-owned provider registry/factory, composition manager and dedicated MapLibre adapter. Only the adapter translates normalized resources into MapLibre operations. Providers do not own the viewport, manipulate UI components, supply operational/module overlays or influence positioning/navigation calculations.

### Composition ownership

**Azimute One owns base-cartography composition.** Providers expose resources and capabilities; they do not decide how resources from different providers are combined. Deployment configuration selects providers/resources, while Azimute One defines the ordering, visibility and styling of independently composable resources. Providers expose data access details and descriptive metadata only; they do not provide recommended styling, layer definitions, paint/layout properties, colours, visibility defaults or ordering.

Semantic metadata is optional for resource availability and rendering: incomplete or absent metadata does not by itself make a resource unusable. Partial metadata may support only mappings justified by the declared information; missing or ambiguous semantics remain `unknown`, with raw provider metadata preserved. Canonical-taxonomy-based filtering and styling use only explicitly mapped semantics. Administrators may configure presentation for otherwise unknown content, but that presentation configuration does not constitute a semantic classification.

A complete MapLibre style document is treated as an **atomic composition resource**. Azimute One may include or exclude it and place it in the overall base-cartography composition, but its internal sources, layers, ordering and styling remain opaque and provider-owned. Independent vector/raster resources are composed and styled entirely by Azimute One. Providers cannot contribute style fragments or styling hints for those resources. Providers do expose semantic schema metadata (such as vector source-layer names, geometry types, attributes, value domains and units, plus raster band metadata where available); Azimute One interprets it and maps it to its own internal cartographic semantics. Unknown tags or missing metadata remain unknown and must not trigger provider-specific assumptions. Azimute One maintains a versioned canonical semantic taxonomy (initially covering land areas, coastlines, water areas, waterways, contextual bathymetry/seabed, contextual seamarks/navigation aids, contextual transport routes, structures, labels, terrain and imagery). Provider-specific mapping definitions translate raw provider schemas into these categories with explicit confidence. Unmapped or ambiguous features remain unknown with their raw metadata preserved. The only styling exception is a complete style document, which remains an opaque, atomic provider-owned resource.

A composition may combine resources from multiple providers. Implicit merging of multiple complete style documents is not supported. At most one atomic style document may occupy a given base-style slot; any more complex style-merging mechanism requires a separate architectural decision. Independent resources may be added around the atomic style only through explicit configuration and adapter-supported insertion points.

### Provider selection and activation

Provider selection and composition are deployment configuration. OpenWaters Seamap remains the intended default contextual presentation. For the project's current open-source, non-commercial phase it may be enabled under the published terms as recorded in ADR-0001. This online-use decision does not grant offline packaging, mirroring or redistribution rights; route-aware offline preparation and its licensing gates are defined by ADR-0004.

A different provider or custom composition must be selectable without changes to positioning, navigation or overlay modules. Authoritative chart providers remain outside this contract.

## Registry and provider lifecycle

- The registry maps stable provider IDs to trusted application-owned factories.
- Duplicate IDs and unknown provider IDs are explicit configuration errors.
- Provider instances are initialized once, used only through the normalized contract and disposed idempotently.
- Provider-specific options are passed only to the matching provider factory.
- Dynamic discovery or installation of third-party executable providers is out of scope.
- Provider lifecycle and MapLibre viewport lifecycle remain separate.

## Composition lifecycle and failure handling

- Validate configuration and resource/capability consistency before changing the active composition.
- Prepare a candidate composition without destroying the active composition.
- Preserve viewport state and independent operational/specialist overlays when activating a new composition.
- Publish the new composition only after successful activation.
- On preparation or activation failure, retain the previous composition, clean up candidate resources and keep providers shared with the active composition alive.
- Dispose replaced providers only after the new composition is active and no longer depends on them.
- Cancellation must leave the manager and adapter agreeing about which composition is active.

The adapter must provide transactional behaviour from the application's perspective. If the renderer cannot guarantee a truly atomic visual transition, it must preserve the old composition until the new one is ready and report any unavoidable transition state.

If no base provider is available, keep the viewport, authoritative chart layer and independent overlays operational and show an explicit contextual-base-unavailable state.

## Availability, attribution and safety boundary

Provider availability, resource availability and viewport coverage are separate states. A reachable provider or successful style-document response does not prove that every resource or tile is available. Unknown coverage remains unknown; missing coverage must not be inferred.

The composition manager aggregates status while preserving provider/resource identity. Attribution is the deduplicated union of provider-level and selected-resource obligations. Required wording and distinct source links must not be lost during deduplication.

The UI presents provider identity, required attribution, provenance, intended-use warnings and contextual/not-for-navigation limitations. Export and offline packaging remain subject to the exact provider and dataset licences.

Provider health is informational and must not change GNSS/positioning validity, route calculations, alarm state or authoritative chart-provider status. Contextual base cartography must never be used for route calculation, hazard detection, safety contours, under-keel clearance, position fixing or alarm evaluation. Canonical semantic categories are for contextual portrayal, labels and filtering only; categories such as bathymetry-context, seamark-context and aid-to-navigation-context are explicitly non-authoritative.

## Error and security model

Normalize failures into stable machine-readable categories: configuration invalid, authorization failed, provider unavailable, resource unavailable, partial failure, missing coverage, unsupported capability/resource, timeout, cancelled, validation failed and unknown. Preserve sanitized diagnostics for logs and concise actionable state for the UI. Retry policy is centrally managed, bounded and must not create retry storms. Cancellation is not an outage.

Remote resource URIs and style documents are untrusted input. Enforce TLS, scheme validation, redirect/host policy and protection against privileged/local URI access. Secrets must not appear in source control, logs or UI metadata. Remote styles must not bypass Azimute One's composition boundary or introduce application-owned overlays.

## Testing decision

Use deterministic fake providers and a fake MapLibre adapter. Tests must cover registry behaviour, capability/resource consistency, resource validation, atomic style handling, multi-provider composition ordering, attribution aggregation, coverage/status distinctions, cancellation, provider replacement and rollback, shared-provider lifetime, cleanup and isolation from navigation state. Tests must not depend on live endpoints.

The detailed reference contract and test scenarios are documented in [Base Cartography Provider Contract](base-cartography-provider-contract.md). The TypeScript definitions are illustrative until Phase 0 permits implementation; no application skeleton is authorized by this ADR.

## Consequences

### Positive
- New base providers can be added or replaced without changing positioning/navigation modules.
- Multiple providers can contribute independent resources to an Azimute One-owned composition.
- Complete provider styles remain usable without fragile style rewriting.
- Provider failures remain isolated from authoritative charts and operational overlays.
- Attribution, provenance, intended-use warnings and coverage become first-class UI data.
- Contract tests are deterministic and do not require live services.

### Trade-offs
- The composition manager and adapter must handle multiple resource types and provider capabilities, while maintaining Azimute One-owned styling for all independent resources. Providers must maintain accurate semantic schema descriptors, and Azimute One must handle incomplete or unfamiliar metadata safely. Azimute One also owns the canonical taxonomy and provider-specific mapping definitions; taxonomy evolution requires versioning and regression review.
- Atomic style documents limit how deeply Azimute One can rearrange their internal layers.
- Provider switching needs staged preparation, transactional activation and rollback semantics.
- The UI must communicate missing contextual coverage without confusing it with chart coverage.
- Exact cache/offline and redistribution rights remain governed by provider-specific review, not by this contract.

## Alternatives considered

1. **Embed provider URLs directly in MapLibre configuration.** Rejected: creates provider coupling in UI/configuration and makes replacement/error handling inconsistent.
2. **Require every provider to return one MapLibre style URL.** Rejected: excludes providers that expose independent raster/vector resources and makes custom compositions unnecessarily rigid.
3. **Let providers instantiate or control the map viewport.** Rejected: duplicates viewport state and risks overlays being coupled to one provider.
4. **Let each provider own the complete composition.** Rejected: prevents Azimute One from combining independent resources across providers and gives providers control over application-level presentation.
5. **Allow providers to recommend styling for independent resources.** Rejected: creates provider-specific presentation behaviour and weakens consistent, deterministic composition. Azimute One must own all styling for independent vector/raster resources.
6. **Use provider-specific raw semantics directly throughout the application.** Rejected: couples presentation and downstream consumers to provider schemas, prevents consistent multi-provider composition and makes provider replacement expensive. Provider-specific mapping definitions translate raw metadata into a versioned Azimute One taxonomy.
7. **Merge arbitrary complete style documents automatically.** Rejected: style documents can contain conflicting source/layer IDs, ordering and assumptions; implicit merging is not deterministic or safe.
8. **Treat base map and chart providers as one interface.** Rejected: their intended use, portrayal, licensing and safety responsibilities differ.

## Follow-up

- Implement typed provider interfaces, registry, composition manager and MapLibre adapter only after Phase 0 authorizes the workspace.
- Implement deterministic fake-provider/adapter and semantic-mapping contract tests before connecting any live provider.
- Define the first production taxonomy version and reviewed provider mappings as separate implementation work; do not treat the illustrative initial category list as a complete hydrographic feature catalogue.
- Keep OpenWaters within the current open-source, non-commercial contextual-use boundary in ADR-0001; reassess commercial use separately and apply ADR-0004's independent licence gate before any offline packaging or redistribution.
- Continue with offline rights/packaging in US #84 and independent chart-provider boundary in US #85.

## References

- [ADR-0001 — Layered cartography and OpenWaters boundary](0001-layered-cartography-and-openwaters-boundary.md)
- [Base Cartography Provider Contract](../base-cartography-provider-contract.md)
- [MapLibre Style Specification](https://maplibre.org/maplibre-style-spec/)
