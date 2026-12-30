# Base Cartography Provider Contract

**Status:** Proposed  
**Related:** EPIC #80, US #82, ADR-0001  
**Scope:** Contextual base cartography only. This contract does not define authoritative chart providers or specialist/operational overlays.

## 1. Purpose and boundary

The Base Cartography Provider supplies contextual geographic presentation: land, coastline, general bathymetric context and other non-authoritative background features. It does not own the production map viewport, navigation state, chart portrayal, route calculations or safety decisions.

Azimute One owns provider selection, configuration, lifecycle, composition, status presentation and the MapLibre adapter. A provider describes available data and capabilities; it does not reach into UI components or positioning/navigation modules.

OpenWaters Seamap is the intended default contextual presentation from ADR-0001, subject to the written-permission activation gate recorded there. Provider selection and composition must remain replaceable per deployment.

### Architectural decisions

1. **Composition is Azimute One-owned.** Providers expose resources and capabilities; they do not decide how resources from different providers are combined.
2. **A complete MapLibre style is an atomic composition resource.** Azimute One may include or exclude it and place it in the overall base-cartography composition, but does not take ownership of its internal layer ordering or styling.
3. **Styling of independent resources is entirely Azimute One-owned.** Providers expose data resources and descriptive metadata only; they do not supply recommended styles, MapLibre layer definitions, paint/layout properties, colours, visibility defaults or ordering. Azimute One defines all presentation for independent vector/raster resources.
4. **Providers expose semantic data metadata, not presentation.** For independent resources, providers describe source-layer structure, geometry, attributes, value domains and units where known. Azimute One interprets these descriptors and maps them to its own cartographic semantics and styling. Provider-specific schema knowledge must not be embedded in the generic composition manager.
5. **Azimute One maintains a canonical semantic taxonomy.** Provider-specific schemas and tags are mapped through provider-specific semantic mappings into versioned Azimute One categories. The generic composition manager consumes canonical categories and never embeds provider-specific field assumptions. Unmapped data remains available as raw metadata and is not silently discarded or guessed.
6. **Base cartography is contextual only.** It must never be promoted to authoritative chart data or used for safety-related navigation decisions.

## 2. Logical components and responsibilities

```mermaid
flowchart LR
  Config[Deployment configuration] --> Composition[Composition definition]
  Composition --> Registry[Provider registry and factory]
  Registry --> Providers[One or more providers]
  Providers --> Contract[Normalized provider resources]
  Contract --> Composer[Azimute One composition manager]
  Composer --> Adapter[MapLibre adapter]
  Adapter --> Viewport[Azimute One map viewport]
  Contract --> Status[Attribution, coverage and status UI]
  Composition --> Composer
  Overlays[Operational and specialist overlays] --> Viewport
```

- **Provider implementation:** knows its service, local dataset or style endpoint and its own terms. It exposes metadata, capabilities, resources and provider-level availability.
- **Provider registry:** maps stable provider IDs to provider factories. It does not contain provider URLs or provider-specific rendering logic.
- **Provider factory:** validates provider-specific configuration and creates an isolated provider instance.
- **Composition definition:** declares which provider resources participate in a deployment's contextual base map and, for independently composable resources, their intended presentation configuration.
- **Composition manager:** resolves provider references, validates compatibility, aggregates metadata/attribution/status and coordinates staged composition changes.
- **MapLibre adapter:** translates the normalized composition into MapLibre operations. Only this adapter knows MapLibre APIs.
- **UI:** displays provider identity, attribution, limitations, availability and coverage feedback using normalized composition data.
- **Overlay services:** remain independent and are composed by Azimute One outside the base-provider contract. A provider cannot register or own operational/specialist overlays.

## 3. Typed contract (TypeScript reference)

The following is a reference contract, not an instruction to create the application workspace before Phase 0. Keep it in architecture documentation until the chart/base-map feasibility gate authorizes implementation.

### 3.1 Common types and provider metadata

```ts
export type BaseMapProviderId = string;
export type BaseMapResourceId = string;

export interface GeoBounds {
  /** [west, south, east, north], WGS84 longitude/latitude degrees. */
  readonly bbox: readonly [number, number, number, number];
}

export interface AttributionItem {
  readonly id: string;
  readonly label: string;
  readonly url?: string;
  readonly required: boolean;
}

export interface DataProvenance {
  readonly provider: string;
  readonly dataset?: string;
  readonly version?: string;
  readonly updatedAt?: string; // ISO-8601 timestamp when known
  readonly sourceDescription?: string;
}

export interface BaseMapMetadata {
  readonly id: BaseMapProviderId;
  readonly displayName: string;
  readonly description?: string;
  readonly provenance: DataProvenance;
  readonly attribution: readonly AttributionItem[];
  readonly intendedUse: "contextual-only";
  readonly warnings: readonly string[];
  readonly termsUrl?: string;
}

export interface BaseMapCapabilities {
  readonly styleDocument: boolean;
  readonly vectorTiles: boolean;
  readonly rasterTiles: boolean;
  readonly offlineData: "native" | "licensed-export" | "none" | "unknown";
  readonly coverage: "reported" | "not-reported";
  readonly dataVersion: "reported" | "not-reported";
}
```

Capabilities describe what the configured provider instance can actually supply, not everything the upstream service might theoretically support. A capability must not be advertised unless the corresponding resource can be returned for the current configuration.

### 3.2 Resource model

```ts
export type GeometryType =
  | "point"
  | "multipoint"
  | "line"
  | "multiline"
  | "polygon"
  | "multipolygon"
  | "raster"
  | "unknown";

export type AttributeValueType =
  | "string"
  | "number"
  | "integer"
  | "boolean"
  | "date"
  | "json"
  | "unknown";

export interface AttributeDescriptor {
  readonly name: string;
  readonly type: AttributeValueType;
  readonly description?: string;
  readonly unit?: string;
  readonly nullable?: boolean;
  /** Known observed/declared values; not a styling instruction. */
  readonly values?: readonly (string | number | boolean)[];
}

export interface VectorLayerDescriptor {
  /** Exact source-layer name used by the vector tile data. */
  readonly sourceLayer: string;
  readonly description?: string;
  readonly geometryTypes: readonly GeometryType[];
  readonly attributes: readonly AttributeDescriptor[];
  /** Optional provider-declared semantic tags, e.g. "waterway" or "seamark". */
  readonly semanticTags?: readonly string[];
}

export interface RasterBandDescriptor {
  readonly band: number;
  readonly name?: string;
  readonly dataType?: AttributeValueType;
  readonly unit?: string;
  readonly noDataValue?: number;
  readonly description?: string;
}

export interface ResourceMetadata {
  readonly id: BaseMapResourceId;
  readonly name: string;
  readonly attribution: readonly AttributionItem[];
  readonly provenance?: DataProvenance;
  readonly coverage?: readonly GeoBounds[];
  readonly minZoom?: number;
  readonly maxZoom?: number;
}

export interface StyleDocumentResource extends ResourceMetadata {
  readonly kind: "style-document";
  readonly format: "maplibre-style";
  readonly uri: string;
}

export interface VectorTileResource extends ResourceMetadata {
  readonly kind: "vector-tiles";
  readonly tileJsonUri?: string;
  readonly tileUris?: readonly string[];
  /** Data schema only; no MapLibre layer or paint/layout definitions. */
  readonly layers: readonly VectorLayerDescriptor[];
}

export interface RasterTileResource extends ResourceMetadata {
  readonly kind: "raster-tiles";
  readonly tileJsonUri?: string;
  readonly tileUris?: readonly string[];
  readonly tileSize?: 256 | 512;
  readonly bands?: readonly RasterBandDescriptor[];
}

export type BaseMapResource =
  | StyleDocumentResource
  | VectorTileResource
  | RasterTileResource;
```

Resource rules:

- Every resource ID must be unique within its provider instance and stable for that instance's lifetime.
- A vector/raster resource must provide either a TileJSON URI or a non-empty tile URI template list; it must not provide neither.
- A style-document resource is opaque and atomic from the composition manager's perspective. The manager must not rewrite its internal sources, layers, ordering or paint/layout properties.
- Resource attribution is mandatory, including an explicitly empty list only where the provider confirms no attribution obligation. Provider-level attribution is also retained; the effective attribution is the deduplicated union of provider and selected-resource obligations.
- Resource coverage is optional. Omission means unknown/not reported, not global coverage.
- Zoom bounds and tile-size values must be validated before the adapter uses them.
- Vector-layer descriptors identify exact source-layer names, geometry types and available attributes. Attribute value domains and units are descriptive data, not style recommendations.
- Semantic tags are optional, provider-declared descriptors; they must not be treated as a universal taxonomy or as instructions for colours, symbols, visibility or ordering. Azimute One may map known tags into its own internal semantic model and must handle unknown tags safely.
- Raster band descriptors describe data type, units and no-data values where known. They do not prescribe colour ramps, thresholds or opacity.
- Missing schema metadata remains explicitly unknown; consumers must not infer field names, geometry or units from provider identity.
- Resource URIs and embedded style references are provider data, not trusted application configuration. The adapter must apply the deployment's network and redirect security policy.

### 3.2.1 Incomplete semantic metadata

Semantic metadata is optional for resource availability and rendering. A resource must not be rejected solely because its provider exposes incomplete or no semantic schema metadata.

- **Complete metadata:** use the declared source-layer, geometry, attribute, value-domain and unit descriptors as available inputs to reviewed provider-specific mappings.
- **Partial metadata:** use only the declared information that is sufficient to support a mapping. Missing fields remain unknown; do not infer them from provider identity or undocumented conventions.
- **Missing metadata:** keep the resource available for rendering, but normalize its semantic classification to `unknown` unless an independently reviewed, explicit mapping supplies sufficient evidence.
- Preserve the original provider metadata and distinguish metadata absence from an empty schema or a confirmed absence of features.
- Canonical-taxonomy-based filtering or styling may use only explicitly mapped semantics. Unknown content may still receive explicit presentation configuration owned by Azimute One, but presentation configuration is not semantic classification and must not silently promote unknown data into a canonical category.
- This rule applies equally to vector resources that expose only TileJSON/source-layer names and to raster resources with incomplete band descriptors.

### 3.3 Canonical semantic taxonomy and mapping

Azimute One owns a versioned, provider-independent taxonomy for the semantic interpretation of independently composable contextual resources. The taxonomy is not a hydrographic chart standard and does not confer navigational authority.

Initial canonical categories:

| Canonical category | Meaning in contextual cartography |
|---|---|
| `land-area` | Land masses and land-cover polygons |
| `coastline` | Shoreline geometry used for contextual depiction |
| `water-area` | Sea, lake, river and other water-surface areas |
| `waterway` | Rivers, channels and other watercourse features shown as context |
| `bathymetry-context` | General depth/bathymetric information explicitly marked non-authoritative |
| `seabed-context` | Seabed type or substrate information shown for context |
| `seamark-context` | Crowdsourced or otherwise non-authoritative seamark depiction |
| `aid-to-navigation-context` | Contextual depiction of navigation aids, not an operational aid database |
| `transport-route-context` | Non-authoritative transport routes and separation/traffic features |
| `structure` | Buildings, bridges, offshore structures and other constructed features |
| `place-label` | Geographic names and labels |
| `terrain` | Elevation, relief and landform context |
| `imagery` | Aerial, satellite or other image coverage |
| `unknown` | Data that cannot be mapped confidently |

The initial list is deliberately extensible. New categories and taxonomy revisions require an explicit versioned change; providers cannot add canonical categories dynamically. Categories ending in `-context` are explicitly non-authoritative. In particular, `bathymetry-context`, `seamark-context` and `aid-to-navigation-context` must never be consumed by route calculation, hazard detection, safety contours, under-keel clearance, position fixing or alarms.

Reference model:

```ts
export type CanonicalSemanticCategory =
  | "land-area"
  | "coastline"
  | "water-area"
  | "waterway"
  | "bathymetry-context"
  | "seabed-context"
  | "seamark-context"
  | "aid-to-navigation-context"
  | "transport-route-context"
  | "structure"
  | "place-label"
  | "terrain"
  | "imagery"
  | "unknown";

export interface SemanticTaxonomyReference {
  readonly id: "azimute-one-cartography";
  readonly version: string;
}

export interface SemanticMappingRule {
  readonly providerId: BaseMapProviderId;
  readonly resourceId: BaseMapResourceId;
  readonly sourceLayer: string;
  /** Raw provider tags/attributes used to recognize the feature class. */
  readonly match: Readonly<Record<string, string | number | boolean>>;
  readonly category: CanonicalSemanticCategory;
  readonly confidence: "exact" | "high" | "approximate";
}

export interface NormalizedSemanticDescriptor {
  readonly taxonomy: SemanticTaxonomyReference;
  readonly category: CanonicalSemanticCategory;
  readonly confidence: "exact" | "high" | "approximate" | "unmapped";
  readonly sourceLayer: string;
  readonly rawSemanticTags: readonly string[];
}
```

Mapping rules:

- Provider-specific mappings live in dedicated provider semantic mapping definitions/adapters, not in the generic composition manager, MapLibre adapter or UI components.
- Mappings use the provider/resource/source-layer identity and declared raw attributes/tags. They must not infer semantics solely from provider identity or a layer name when evidence is ambiguous.
- A mapping records its confidence. Approximate mappings must not be silently treated as exact.
- Unmapped or ambiguous features retain their raw source-layer and attribute metadata and normalize to `unknown`; the system must not invent a canonical classification.
- The same canonical category has the same Azimute One meaning across providers. Provider-specific distinctions that cannot be represented safely remain in raw metadata or require a reviewed taxonomy extension.
- Canonical categories may inform contextual styling, labels and filtering only. They are not a substitute for authoritative chart object classification and must not feed safety/navigation logic.
- Taxonomy and mapping versions are recorded with normalized composition metadata so a rendering change can be traced and reproduced.

### 3.3 Availability and normalized errors

```ts
export type ProviderAvailabilityState =
  | "available"
  | "degraded"
  | "unavailable"
  | "unknown";

export interface ProviderAvailability {
  readonly state: ProviderAvailabilityState;
  readonly checkedAt: string;
  readonly message?: string;
  readonly missingCoverage?: readonly GeoBounds[];
}

export type BaseMapErrorCode =
  | "CONFIGURATION_INVALID"
  | "AUTHORIZATION_FAILED"
  | "PROVIDER_UNAVAILABLE"
  | "RESOURCE_UNAVAILABLE"
  | "PARTIAL_FAILURE"
  | "MISSING_COVERAGE"
  | "UNSUPPORTED_CAPABILITY"
  | "UNSUPPORTED_RESOURCE"
  | "TIMEOUT"
  | "CANCELLED"
  | "VALIDATION_FAILED"
  | "UNKNOWN";

export interface BaseMapError {
  readonly code: BaseMapErrorCode;
  readonly message: string;
  readonly providerId?: BaseMapProviderId;
  readonly resourceId?: BaseMapResourceId;
  readonly retryable: boolean;
  readonly cause?: unknown; // diagnostic use only; never expose raw cause to UI
}

export interface BaseMapProviderConfig {
  readonly options: Readonly<Record<string, string | number | boolean>>;
}
```

Error semantics:

- Errors crossing the provider/manager/adapter boundary must be normalized to BaseMapError.
- The code is machine-readable and stable; message is diagnostic and must not be used for branching.
- retryable is advisory. Retry policy, limits and backoff are owned by Azimute One, not individual providers.
- CANCELLED is not a provider outage and must not mark the provider unavailable.
- MISSING_COVERAGE is distinct from service/resource failure. Unknown coverage must not be converted into missing coverage.
- Raw causes may be logged in a controlled diagnostic channel, with credentials and sensitive request data removed.

### 3.4 Provider interface

```ts
export interface BaseMapProvider {
  readonly id: BaseMapProviderId;

  initialize(
    config: BaseMapProviderConfig,
    signal?: AbortSignal
  ): Promise<void>;

  getMetadata(signal?: AbortSignal): Promise<BaseMapMetadata>;
  getCapabilities(signal?: AbortSignal): Promise<BaseMapCapabilities>;
  getResources(signal?: AbortSignal): Promise<readonly BaseMapResource[]>;

  getAvailability(
    viewport?: GeoBounds,
    signal?: AbortSignal
  ): Promise<ProviderAvailability>;

  dispose(): Promise<void>;
}
```

Provider lifecycle:

- Instances are created by the registry/factory and initialized once.
- Calls before successful initialization or after disposal must fail with a normalized lifecycle/validation error.
- initialize must be safe to abandon through cancellation. dispose must be idempotent and release provider-owned handles/subscriptions.
- Providers own only their own resources. They must not mutate MapLibre, viewport state, application composition or overlays.
- Providers must not retain ownership of resources after dispose completes.
- A provider may expose multiple resources; their internal ordering is not meaningful unless the resource is an atomic style document.

## 4. Registry and factory contract

The registry is an application-owned mapping from stable provider IDs to factories. Provider registration is performed by trusted application composition code, not by remote provider metadata or runtime discovery from untrusted endpoints.

Reference shape:

```ts
export interface BaseMapProviderFactory {
  readonly providerId: BaseMapProviderId;
  create(): BaseMapProvider;
}

export interface BaseMapProviderRegistry {
  register(factory: BaseMapProviderFactory): void;
  has(providerId: BaseMapProviderId): boolean;
  create(
    providerId: BaseMapProviderId,
    config: BaseMapProviderConfig
  ): Promise<BaseMapProvider>;
}
```

Registry/factory rules:

- Duplicate provider IDs are rejected; registration must not silently replace an existing factory.
- Unknown provider IDs fail with CONFIGURATION_INVALID.
- Factory creation must return an instance whose id matches providerId.
- Provider-specific options are passed only to the matching factory/provider.
- Secrets must be supplied through the approved secret/configuration mechanism and must not be persisted in ordinary configuration, logged or returned in metadata.
- Registry registration is static/trusted application wiring for the initial architecture. Dynamic plugin discovery and third-party executable provider installation are out of scope.

## 5. Composition model

### 5.1 Ownership and configuration

Azimute One owns the composition. Deployment configuration selects provider instances and resources and defines how independently composable resources are rendered.

Conceptual configuration:

```yaml
baseCartography:
  enabled: true
  resources:
    - provider: openwaters-seamap
      resource: default-style
      mode: atomic-style
      enabled: false # permission gate in ADR-0001
    - provider: local-bathymetry
      resource: bathymetry-raster
      mode: raster-layer
      enabled: false
      presentation:
        opacity: 0.65
        visibility: visible
```

This is illustrative, not a frozen serialization schema. The OpenWaters entry remains disabled until the written-permission gate in ADR-0001 is cleared.

For independently composable resources, providers expose semantic schema metadata (for example vector source-layer names, geometry types, attribute names/types/value domains/units, and raster band metadata where available). This metadata describes the data only and does not prescribe presentation. Azimute One owns all presentation: MapLibre source/layer construction, layer ordering, visibility, opacity, colours, paint/layout properties and styling. Providers expose only data access details and descriptive/semantic metadata (such as source-layer names, geometry types, attributes, units, provenance, coverage, zoom limits and attribution). They must not return recommended styles, layer definitions, paint/layout properties or presentation defaults. Provider-specific source details remain inside the resource descriptor/provider. A complete style document is the sole exception: it is included or excluded as one atomic style resource, and its internal style remains provider-owned and opaque.

### 5.2 Composition constraints

- A composition may combine resources from multiple providers.
- A style-document resource is atomic. It cannot be interleaved with independently composed layers inside that style document.
- A composition cannot contain more than one active atomic style document in the same base-style slot. If multiple complete styles are desired, the deployment must choose one or define a separately reviewed style-composition mechanism; implicit style merging is prohibited.
- Independent vector/raster resources may be layered above or below the selected atomic style only through explicit Azimute One composition configuration and adapter-supported insertion points. Their complete MapLibre presentation is authored and maintained by Azimute One; providers cannot contribute style fragments or suggested layer definitions.
- Composition order is explicit and deterministic. No ordering is inferred from provider response order.
- Unsupported resource combinations fail validation before changing the active composition.
- Operational and specialist overlays are not part of this composition and must survive base-map composition changes.
- Authoritative charts remain a separate layer/provider domain and must not be inserted into base-cartography composition.

### 5.3 MapLibre adapter interface

```ts
export interface PreparedBaseMapComposition {
  readonly id: string;
  readonly attribution: readonly AttributionItem[];
}

export interface BaseMapAdapter {
  prepare(
    resources: readonly BaseMapResource[],
    signal?: AbortSignal
  ): Promise<PreparedBaseMapComposition>;

  activate(
    prepared: PreparedBaseMapComposition
  ): Promise<void>;

  discard(
    prepared: PreparedBaseMapComposition
  ): Promise<void>;

  getActiveCompositionId(): string | undefined;
}
```

The interface is a reference boundary, not a prescribed MapLibre implementation. The adapter is responsible for:

- Translating independent vector/raster resources into MapLibre sources and layers according to the Azimute One composition definition.
- Loading a complete style document as an atomic style resource without rewriting its internal style.
- Preserving the viewport and reattaching/reconciling Azimute One-owned overlays when a MapLibre style replacement requires it.
- Keeping provider and viewport lifecycles separate.
- Returning normalized errors for unsupported resources, invalid styles, failed source registration and activation failures.
- Tracking adapter-owned resources so cleanup cannot remove unrelated overlays or chart layers.

No provider implementation, composition manager or UI component may call MapLibre APIs directly.

## 6. Provider and composition lifecycle

### 6.1 Initial activation

1. Validate deployment configuration and composition references.
2. Resolve each enabled provider ID through the registry.
3. Create and initialize provider instances.
4. Retrieve metadata, capabilities and resources.
5. Validate resource identity, capability consistency, URI shape, attribution and composition compatibility.
6. Ask the adapter to prepare the candidate composition without replacing the active composition.
7. Activate the prepared composition.
8. Publish effective attribution, provider/resource status and composition identity.
9. Retain provider instances for subsequent availability checks and lifecycle management.

If no valid composition can be prepared, the viewport remains operational and the UI reports contextual base cartography as unavailable. This must not be represented as an authoritative-chart failure.

### 6.2 Replacement and rollback

1. Build and validate a candidate composition independently of the active one.
2. Initialize any new provider instances and prepare the candidate resources.
3. Preserve the current viewport state and independent overlays.
4. Activate the candidate composition.
5. Publish the new composition state only after activation succeeds.
6. Dispose old provider instances only after the new composition is active and no longer needs their resources.

If preparation or activation fails, retain the previous active composition and its provider instances. Discard candidate adapter resources and dispose only candidate provider instances created for the failed attempt. Do not dispose providers shared with the active composition.

The adapter must provide transactional behaviour from the application's perspective: either the candidate becomes active, or the previous composition remains active. If the underlying renderer cannot guarantee a truly atomic visual transition, it must still preserve the old composition until the new one is ready and report any unavoidable transition state explicitly.

Cancellation before activation discards the candidate. Cancellation after activation begins must resolve to a known active composition; it must never leave the manager believing one composition is active while the adapter displays another.

## 7. Availability, coverage and status aggregation

Provider availability, resource availability and viewport coverage are different concepts:

- **Provider availability:** whether the provider can currently answer requests and supply its declared resources.
- **Resource availability:** whether a particular style/tile resource can be loaded and used.
- **Viewport coverage:** whether the selected resource reports data for the current geographic viewport.

The composition manager aggregates these states without losing their individual source identity. The UI must be able to identify which provider/resource is unavailable or degraded.

Rules:

- A provider being reachable does not prove that every resource or tile is available.
- A successful style-document response does not prove that all referenced sources or tiles are available.
- Missing coverage is reported only when known from provider/resource evidence. Unknown coverage remains unknown.
- Partial tile failures may produce a degraded resource/composition state; transient individual tile failures should be summarized rather than generating excessive helmsperson alerts.
- A provider outage must not change GNSS/positioning validity, route calculations, alarm state or authoritative chart-provider status.
- Retry/backoff is centrally managed, bounded and jittered. Cancellation is not retried as an outage.

## 8. Attribution, provenance and user-facing metadata

The effective attribution for a composition is the deduplicated union of provider-level and selected-resource attribution obligations. Deduplication must not remove distinct required wording or source links.

The UI must make provider identity and required attribution visible whenever provider content is displayed, including when a style document embeds several datasets. Display a concise source label and contextual/not-for-navigation warning in the map UI, with full required credits, provenance and terms accessible in the map information/about surface.

Attribution must remain visible in screenshots/exports where provider terms require it. Export behaviour must be reviewed against the specific licence; this contract does not grant export or redistribution rights.

## 9. Security and operational requirements

- Only trusted deployment configuration may select providers or define composition.
- Remote resource URIs and style documents are untrusted input. Enforce TLS, validate schemes, apply redirect and host allow-list policy, and prevent local-file or privileged-scheme access unless explicitly approved for a local provider.
- Do not persist secrets in source control, style URLs, logs or UI metadata.
- Apply request timeouts, bounded retries and backoff; avoid retry storms when connectivity is lost.
- Respect provider rate limits and cache headers; do not infer permission to persist tiles from technical cacheability.
- Keep provider requests and status telemetry separate from safety-critical sensor/positioning telemetry.
- Do not allow remote style documents to introduce arbitrary application-owned overlays or bypass the Azimute One composition boundary.

## 10. Deterministic contract and adapter tests

Tests use fake providers and a fake MapLibre adapter; no network calls or live tile endpoints are required.

| Scenario | Expected result |
|---|---|
| Valid provider initialization | Metadata, capabilities and at least one valid resource are returned |
| Unknown provider ID | Registry returns CONFIGURATION_INVALID |
| Duplicate provider registration | Registration is rejected without replacing the existing factory |
| Factory returns mismatched ID | Provider creation fails validation |
| Capability/resource mismatch | Contract validation rejects the provider result |
| Invalid tile resource | Missing TileJSON and tile URI templates are rejected |
| Missing attribution declaration | Resource validation fails unless provider explicitly declares no attribution obligation |
| Unknown licence/offline rights | State remains unknown; no offline packaging is enabled |
| Atomic style resource | Style is included as one opaque resource; internal layers are not rewritten |
| Multiple atomic styles in one slot | Composition validation rejects the ambiguous composition |
| Mixed independent resources | Explicit Azimute One-authored styling and ordering are passed to the adapter; provider styling hints are neither accepted nor required |
| Provider returns styling hints for an independent resource | Hints are not part of the contract and are ignored/rejected at validation boundary |
| Vector semantic metadata | Source-layer names, geometry types and attributes are exposed without MapLibre style definitions |
| Partial semantic metadata | Only evidence-backed fields are mapped; missing fields remain unknown and the resource remains renderable |
| No semantic metadata | Resource remains renderable; semantic classification stays unknown and raw metadata is preserved |
| Explicit presentation of unknown content | Azimute One-owned styling is allowed but does not change semantic classification |
| Unknown semantic tag or missing attribute metadata | Consumer handles it as unknown; no provider-specific assumption or inferred style is applied |
| Raster band metadata | Units/no-data information is exposed where known without prescribing a colour ramp or threshold |
| Provider-specific semantic mapping | Raw schema is mapped to a canonical category with explicit confidence |
| Ambiguous/unmapped provider feature | Preserved as unknown with raw metadata; no guessed category or safety use |
| Taxonomy version change | Mapping and normalized output record the taxonomy version for reproducibility |
| Unsupported resource combination | Preparation fails before active composition changes |
| Provider unavailable | Status is unavailable; viewport, charts and independent overlays remain alive |
| Partial coverage | Missing coverage is reported separately from service failure |
| Tile/resource partial failure | Affected resource/composition is degraded without changing navigation state |
| Provider switch succeeds | New composition active; viewport and overlays preserved |
| Provider switch fails | Existing composition retained; candidate resources cleaned up |
| Cancellation before activation | Candidate is discarded and active composition is unchanged |
| Cancellation during activation | Manager and adapter agree on the resulting active composition |
| Shared provider during replacement | Provider used by active and candidate compositions is not disposed prematurely |
| Attribution aggregation | All required provider/resource credits are present and correctly deduplicated |
| Provider-specific URL regression | Adapter has no provider URL, ID or endpoint assumptions |
| Secret handling | Credentials are absent from metadata, UI state and diagnostic output |

Additional property/contract tests verify stable identity, resource uniqueness, zoom/URI validation, attribution propagation, cancellation/disposal semantics, rollback and isolation from navigation/positioning state.

## 11. Decision dependencies and non-goals

This contract defines a base-cartography boundary, not the authoritative chart-provider interface (US #85), offline distribution/licensing policy (US #84), or module-overlay contract. It does not select a chart engine, mandate a provider SDK, or authorize OpenWaters use. The written-permission and licence gates in ADR-0001 remain in force.

The typed reference contract should be translated into implementation and deterministic tests only after the project feasibility gate authorizes the application workspace and MapLibre integration.
