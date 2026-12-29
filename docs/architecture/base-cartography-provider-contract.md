# Base Cartography Provider Contract

**Status:** Proposed  
**Related:** EPIC #80, US #82, ADR-0001  
**Scope:** Contextual base cartography only. This contract does not define authoritative chart providers or specialist/operational overlays.

## 1. Purpose and boundary

The Base Cartography Provider supplies contextual geographic presentation: land, coastline, general bathymetric context and other non-authoritative background features. It does not own the production map viewport, navigation state, chart portrayal, route calculations or safety decisions.

Azimute One owns provider selection, configuration, lifecycle, status presentation and the MapLibre adapter. A provider describes available data and capabilities; it does not reach into UI components or positioning/navigation modules.

OpenWaters Seamap is the intended default provider/style from ADR-0001, subject to the written-permission activation gate recorded there. Provider selection must remain replaceable per deployment.

## 2. Logical components

```mermaid
flowchart LR
  Config[Deployment configuration] --> Registry[Base provider registry]
  Registry --> Provider[Selected provider]
  Provider --> Contract[Normalized provider contract]
  Contract --> Adapter[MapLibre adapter]
  Adapter --> Viewport[Azimute One map viewport]
  Contract --> Status[Attribution · coverage · status UI]
  Overlays[Operational and specialist overlays] --> Viewport
```

- **Provider implementation:** knows its service, local dataset or style endpoint and its own terms.
- **Provider registry/factory:** selects and constructs a provider from deployment configuration.
- **Normalized contract:** exposes metadata, capabilities, map resources, health and lifecycle without exposing provider-specific SDKs.
- **MapLibre adapter:** translates supported normalized resources into MapLibre style/source/layer operations. Only this adapter knows MapLibre APIs.
- **UI:** displays provider identity, attribution, limitations, availability and coverage feedback using contract data.
- **Overlay services:** remain independent and are composed by Azimute One, not registered as base-provider content.

## 3. Typed contract (TypeScript reference)

The following is a reference contract, not an instruction to create the application workspace before Phase 0. Keep it in architecture documentation until the chart/base-map feasibility gate authorizes implementation.

```ts
export type BaseMapProviderId = string;

export interface GeoBounds {
  /** [west, south, east, north], WGS84 longitude/latitude degrees. */
  readonly bbox: readonly [number, number, number, number];
}

export interface AttributionItem {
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
  readonly coverage?: readonly GeoBounds[];
  readonly termsUrl?: string;
}

export interface BaseMapCapabilities {
  /** A complete renderer style document is available. */
  readonly styleDocument: boolean;
  /** Provider exposes independently addressable vector tile sources. */
  readonly vectorTiles: boolean;
  /** Provider exposes independently addressable raster tile sources. */
  readonly rasterTiles: boolean;
  /** Provider can supply locally usable data without a network connection. */
  readonly offlineData: "native" | "licensed-export" | "none" | "unknown";
  /** Provider can report geographic coverage. */
  readonly coverage: boolean;
  /** Provider can report source/data version or update time. */
  readonly dataVersion: boolean;
}

export interface StyleDocumentResource {
  readonly kind: "style-document";
  readonly format: "maplibre-style";
  readonly uri: string;
  readonly attribution: readonly AttributionItem[];
}

export interface VectorTileResource {
  readonly kind: "vector-tiles";
  readonly tileJsonUri?: string;
  readonly tileUris?: readonly string[];
  readonly attribution: readonly AttributionItem[];
  readonly minZoom?: number;
  readonly maxZoom?: number;
}

export interface RasterTileResource {
  readonly kind: "raster-tiles";
  readonly tileJsonUri?: string;
  readonly tileUris?: readonly string[];
  readonly attribution: readonly AttributionItem[];
  readonly minZoom?: number;
  readonly maxZoom?: number;
  readonly tileSize?: 256 | 512;
}

export type BaseMapResource =
  | StyleDocumentResource
  | VectorTileResource
  | RasterTileResource;

export interface ProviderAvailability {
  readonly state: "available" | "degraded" | "unavailable" | "unknown";
  readonly checkedAt: string;
  readonly message?: string;
  readonly missingCoverage?: readonly GeoBounds[];
}

export interface BaseMapProviderConfig {
  readonly options: Readonly<Record<string, string | number | boolean>>;
}

export interface BaseMapProvider {
  readonly id: BaseMapProviderId;

  /** Validate configuration and prepare provider resources. Safe to call once per instance. */
  initialize(config: BaseMapProviderConfig, signal?: AbortSignal): Promise<void>;

  getMetadata(signal?: AbortSignal): Promise<BaseMapMetadata>;
  getCapabilities(signal?: AbortSignal): Promise<BaseMapCapabilities>;
  getResources(signal?: AbortSignal): Promise<readonly BaseMapResource[]>;
  getAvailability(
    viewport?: GeoBounds,
    signal?: AbortSignal
  ): Promise<ProviderAvailability>;

  /** Release subscriptions, handles and provider-owned resources. */
  dispose(): Promise<void>;
}
```

### Contract invariants

1. All provider methods are asynchronous, cancellable where practical, and must reject with typed/normalized errors rather than silently returning empty data on failure.
2. A provider must not claim a capability unless it can provide the corresponding resource for the selected configuration.
3. At least one usable resource must be returned after successful initialization.
4. Every resource must carry all attribution required for that resource; metadata attribution alone is not sufficient if resource-level obligations differ.
5. Unknown coverage, freshness, offline rights or licence status must be represented as unknown, never inferred.
6. Provider identifiers are stable configuration keys, not display labels.
7. A provider cannot emit authoritative chart objects or influence navigation calculations.
8. No credentials, private tokens or provider-specific objects are exposed to UI or overlay modules.

## 4. MapLibre integration boundary

The MapLibre adapter consumes only `BaseMapProvider` results. It must not contain OpenWaters URLs, style IDs, source names, attribution strings, API credentials or assumptions about a particular provider.

Adapter responsibilities:
- Translate `style-document` resources into MapLibre style loading/replacement.
- Translate vector/raster resources into MapLibre source/layer definitions when a deployment chooses a custom composition.
- Preserve provider attribution and source metadata for the UI.
- Handle source replacement without resetting operational or specialist overlays.
- Validate unsupported resource combinations and report them as explicit adapter errors.
- Keep provider lifecycle and MapLibre map lifecycle separate; disposing/replacing a provider must not destroy the viewport or unrelated overlays.

A provider may offer a complete style document (as Seamap does) or separate vector/raster resources for custom composition. The contract does not require every provider to implement every capability. The adapter must reject unsupported combinations clearly rather than silently omit layers.

## 5. Configuration and replacement

Deployment configuration selects a provider by stable ID and supplies provider-specific options through the provider factory. The application must not hard-code provider URLs or secrets.

Conceptual configuration:

```yaml
baseCartography:
  provider: openwaters-seamap
  enabled: false # stays disabled until the written-permission gate in ADR-0001 is cleared
  composition: provider-default
  options: {}
```

The example deliberately leaves OpenWaters disabled until written permission is confirmed. An alternative provider can be selected without changing navigation, positioning or overlay modules.

Provider replacement sequence:
1. Construct and initialize the candidate provider.
2. Validate metadata, required attribution, capabilities and at least one usable resource.
3. Ask the MapLibre adapter to stage and validate the replacement.
4. Switch the base-map composition atomically where possible.
5. Publish the new provider status and attribution.
6. Dispose the old provider only after the new composition is active.

If staging fails, keep the current provider/composition and report the failure. If no provider is available, retain the viewport and operational/chart overlays, show a clear missing-base-map state, and never imply that the missing contextual layer is an authoritative chart failure.

## 6. Status, coverage and error model

The UI must distinguish:
- Provider unavailable (service or local source cannot be reached).
- Degraded (partial resource/tile failure or stale metadata).
- Missing coverage (provider is reachable but has no data for the current viewport).
- Unsupported capability/resource (configuration cannot be represented by the adapter).
- Configuration/authorization failure (invalid options, denied request or missing permission).
- Unknown status (provider cannot establish health).

Do not treat an HTTP success for a style document as proof that all tiles or geographic coverage are available. Tile-level failures should be surfaced through adapter/provider telemetry and summarized without flooding the helmsperson with transient individual requests.

The contextual base layer may be absent while authoritative charts and Azimute One overlays remain visible. No base-map provider status is allowed to change GNSS, positioning, navigation calculations or alarm state.

## 7. Attribution and user-facing metadata

The UI must make provider identity and required attribution visible whenever provider content is displayed, including when a style document embeds several datasets. The provider must return attribution entries and applicable terms/source links. The application must not assume one attribution string covers all underlying sources.

Display a concise source label and contextual/not-for-navigation warning in the map UI, with full attribution accessible in the map information/about surface. Attribution must remain visible in screenshots/exports where the provider terms require it; export behaviour must be reviewed against the specific licence.

## 8. Deterministic contract tests

Tests should use a fake provider and a fake MapLibre adapter; no network calls or live tile endpoints are required.

| Scenario | Expected result |
|---|---|
| Valid provider initialization | Metadata, capabilities and at least one resource are returned |
| Invalid configuration | Initialization fails with normalized configuration error |
| Capability/resource mismatch | Contract validation rejects the provider result |
| Missing attribution | Resource validation fails |
| Unknown licence/offline rights | State remains unknown; no offline packaging is enabled |
| Provider unavailable | Status is unavailable; map viewport and other overlays remain alive |
| Partial coverage | Missing coverage is reported separately from service failure |
| Unsupported raster/vector/style resource | Adapter returns explicit unsupported-capability error |
| Provider switch succeeds | New base composition active; overlays and viewport state preserved |
| Provider switch fails | Existing composition retained; failure surfaced |
| Cancellation/disposal | In-flight work is cancelled where possible and resources released |
| Provider-specific URL regression | Adapter tests prove no provider URL/identifier assumptions exist |

Property/contract tests should also verify stable provider identity, attribution propagation, cancellation semantics and that provider failures cannot mutate navigation/positioning state.

## 9. Security and operational requirements

- Only trusted deployment configuration may select providers or supply credentials.
- Do not persist secrets in source control, style URLs, logs or UI metadata.
- Enforce TLS for remote resources and define a policy for redirects and host allow-lists before production.
- Apply request timeouts, bounded retries and backoff; avoid retry storms when connectivity is lost.
- Respect provider rate limits and cache headers; do not infer permission to persist tiles from technical cacheability.
- Keep provider requests and status telemetry separate from safety-critical sensor/positioning telemetry.

## 10. Decision dependencies and non-goals

This contract defines a base-cartography boundary, not the authoritative chart-provider interface (US #85), offline distribution/licensing policy (US #84), or module-overlay contract. It does not select a chart engine, mandate a provider SDK, or authorize OpenWaters use. The written-permission and licence gates in ADR-0001 remain in force.

The typed reference contract should be translated into implementation and deterministic tests only after the project feasibility gate authorizes the application workspace and MapLibre integration.
