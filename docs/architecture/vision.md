# Azimute One — Architecture Vision

**Status:** Proposed  
**Stage:** Discovery and feasibility  
**Product direction:** Touchscreen-first marine navigation appliance  
**Tagline:** Your course. Your instruments. Your sea.

## 1. Purpose

Azimute One aims to provide a modern, modular marine navigation platform that combines chart display, vessel position, navigation instruments, AIS, route and waypoint planning, track recording, and alarms in one coherent interface.

The primary appliance target is a Raspberry Pi 5 with a 7–10 inch touchscreen, but Azimute One must also run on conventional x86-64 (AMD64) computers. ARM64 is an initial deployment target, not an architectural restriction. The same core application, chart compatibility, data integrations, and user workflows should be available on both architectures wherever dependencies permit. The software should be usable without internet access and should leave room for future hardware, chart sources, and marine-data integrations.

This document records an architectural direction, not a commitment to implement every proposed component immediately. In particular, chart-engine feasibility must be established before the application structure is built around a particular engine.

## 2. Goals and non-goals

### Goals

- Provide a legible chart-centred interface suitable for touch input and compact displays.
- Support offline chart access and local persistence of routes, waypoints, tracks, and configuration.
- Ingest and normalize onboard data through Signal K and relevant NMEA interfaces.
- Display vessel position, heading, speed, depth, wind, AIS targets, and data-quality/freshness indicators where available.
- Support route planning, track recording, cross-track error, ETA, and configurable alarms as the system matures.
- Run as a recoverable appliance with controlled software updates, diagnostics, and resilience to power interruption.
- Support both ARM64 (including Raspberry Pi 5) and x86-64/AMD64 Linux systems from the same codebase, with architecture-specific packaging only where required.
- Serve multiple simultaneous browser clients from one onboard instance, including the chart-table display, cockpit tablet, and phone over the boat's local Wi-Fi, without requiring internet access.
- Keep vessel/navigation state consistent across clients while allowing each client to maintain its own presentation state, such as chart pan, zoom, and panel layout.
- Keep interfaces between the UI, chart rendering, marine data, and navigation calculations explicit and testable.

### Non-goals for the first release

- Replacing certified navigation equipment or the watchkeeper's judgement.
- Depending on a cloud service or a continuous internet connection for core navigation.
- Implementing every chart format or every instrument protocol from day one.
- Building a new chart-rendering engine before evaluating mature alternatives.
- Promising support for encrypted or commercially licensed chart formats before licensing and technical feasibility are understood.

## 3. Architectural principles

1. **Validate before standardizing.** Build a focused proof of concept for chart rendering, chart formats, and performance on the actual target hardware before finalizing the stack.
2. **Offline-first by design.** Network access may enrich the system, but local charts and core functions should not require it.
3. **Safety-related data must be explicit.** Preserve timestamps, source, validity, and freshness. Missing or stale sensor data must not silently look current.
4. **Separate presentation from navigation logic.** The UI should not own authoritative navigation calculations or alarm evaluation.
5. **Prefer reuse, with boundaries.** Use existing projects and libraries when technically suitable, actively maintained enough, and compatible with the desired distribution and licence.
6. **Test the failure modes.** Simulate lost sensors, invalid values, GPS jumps, network interruptions, full storage, and abrupt power loss.
7. **Keep the first deployment small.** Begin with the minimum number of processes and expand only where separation provides a clear reliability, security, or maintenance benefit.
8. **Be hardware-architecture agnostic.** Keep application logic and APIs portable across ARM64 and x86-64. Isolate native dependencies, system packages, and hardware-specific capabilities behind documented adapters.
9. **One onboard service, multiple clients.** The boat hosts the authoritative application services and navigation state. Browser clients connect over the local network rather than running independent copies of the navigation system.
10. **Shared state, local presentation.** Vessel state, active route, waypoints, AIS data, and alarm state are shared. Chart viewport, zoom/pan, visible panels, and other presentation preferences are independent per client unless explicitly designed otherwise.
11. **Local network first, secure by default.** Core operation must work on the boat's Wi-Fi without internet. Authenticate clients, authorize state-changing actions, and do not expose onboard services directly to the public internet.
12. **Containerize for portability, not for its own sake.** Prefer Docker images and Compose for reproducible multi-architecture deployment and isolating services with distinct dependencies or lifecycle needs. Keep the initial process/container count small; hardware access, networking, persistence, and offline updates must be designed explicitly.

## 4. Proposed runtime architecture

The following is a conceptual target. The first implementation may combine some responsibilities into fewer processes.

### User interface

**Candidate:** React, TypeScript, and Vite as a local single-page application.

Responsibilities:
- Chart viewport and overlays.
- Touchscreen navigation and compact instrument panels.
- Route and waypoint editing.
- Instrument status, AIS presentation, alarms, and configuration.
- Day/night presentation and clear stale-data states.

A local SPA is preferred over Next.js for the appliance UI because server-side rendering and a web deployment model are not primary requirements.

### Navigation API

A local service exposing documented HTTP endpoints for configuration, route/waypoint CRUD, chart catalogue and import operations, plus WebSocket or an equivalent streaming interface for live vessel state and events.

The UI should consume stable API contracts rather than access internal services or the database directly.

### Multi-client access and session model

Azimute One is a **single onboard navigation service with multiple simultaneous browser clients**. The chart-table display, a cockpit tablet, and a phone connected to the boat's Wi-Fi all use the same onboard instance and see the same authoritative navigation state. The phone does not need a separate installation, a separate backend, or an internet connection; a local address such as `http://azimute.local` may be provided where local name resolution supports it.

The API is the authoritative source for shared state, including vessel data, active route, waypoints, AIS state, track status, and alarms. Use HTTP for durable operations and WebSockets or an equivalent event stream for live updates. State changes made on one client should propagate promptly to the others.

Each client has independent presentation state by default: chart pan and zoom, selected panels, layout, and other display preferences must not unexpectedly move or reconfigure other screens. Shared actions such as editing the active route should be reflected across clients.

The responsive UI should adapt to a chart-table display, tablet, and phone. Small-screen layouts should prioritize legibility and large touch targets without silently removing important alarm or data-quality information.

Authentication and authorization are required for connected clients. Define permissions and safeguards for state-changing or safety-sensitive actions; route changes, alarm acknowledgement, and any future autopilot commands must not be treated as equivalent to passive viewing. High-impact commands may require explicit confirmation, and concurrent edits need predictable conflict handling. Remote access from outside the boat is a later capability and must use a secure access mechanism such as a VPN rather than exposing local services directly to the internet. The local network must remain useful when the internet is unavailable.

### Marine-data integration

**Candidate:** Signal K Server as the main integration and normalization point for onboard data, with NMEA 0183 and other required sources connected through supported adapters.

Responsibilities:
- Connect to available onboard data sources.
- Normalize values and expose live data to Azimute One.
- Preserve source and timestamp information where available.
- Surface unavailable, invalid, or stale data rather than inventing defaults.

Signal K and the Azimute One API should have distinct roles: Signal K handles marine-data integration; the local API exposes Azimute One's application-specific capabilities.

### Cartography layers and provider boundaries

Azimute One treats cartography as a composition of independent layers, not as one monolithic chart source. The production map viewport is owned by Azimute One; providers supply data and capabilities through explicit boundaries.

The conceptual layer stack, from bottom to top, is:

1. **Default contextual cartography — OpenWaters Seamap.** Seamap is the default baseline map presentation. It is a composed MapLibre style that brings together the Seascape bathymetry product with land/base-map content and nautical context such as seamarks, lights, buoys and other maritime features. It is contextual visualization, not an authoritative nautical chart. Seascape remains independently usable as the bathymetry product/layer when a deployment needs a custom composition.
2. **Authoritative navigational charts.** Independently managed chart datasets and their appropriate portrayal engines. This layer is kept separate from the contextual base and is the only cartographic source eligible to supply chart-derived information for navigation workflows, after format-specific validation and licensing.
3. **Azimute One operational overlays.** Own-ship position, routes, waypoints, tracks, AIS targets, instrument-derived information, alarms and other application-owned state. These are driven by Azimute One's navigation and marine-data services, not by the base-map provider.
4. **Specialist module overlays.** Optional domain-specific visualizations supplied by modules such as Azimute Polaris through a documented overlay contract. A module may provide observations, position lines or explanatory graphics, but it does not create, own or replace the production map viewport.

Provider boundaries should be independent:
- A **Base Cartography Provider** supplies contextual base-map styles and independently addressable component layers, tiles, coverage, attribution and provider status. OpenWaters Seamap is the default provider/style in the target configuration; deployments may override it with another appropriately licensed provider or a custom composition.
- A **Navigational Chart Provider** supplies chart datasets, metadata, coverage and access to the appropriate chart portrayal path.
- **Operational overlay services** publish Azimute One-owned navigation state.
- A **Module Overlay Provider** contributes module-owned visual content through Azimute One's map composition API.

These are logical contracts, not a commitment to separate processes. Each provider should declare its source/provenance, licence and attribution requirements, coverage, dataset/version or update information, offline capability, availability and limitations. The map composition layer must not silently promote contextual data into authoritative chart data. The typed base-provider contract, capability model, lifecycle, replacement behaviour and MapLibre adapter boundary are specified in [Base Cartography Provider Contract](base-cartography-provider-contract.md) and [ADR-0002](adr/0002-base-cartography-provider-contract.md).

#### Cartography composition view

```mermaid
flowchart TB
    Base[Base cartography provider<br/>Contextual seascape] --> Map[Azimute One map composition]
    Charts[Navigational chart providers<br/>Validated chart datasets + portrayal] --> Map
    Ops[Azimute One operational overlays<br/>Position · routes · AIS · tracks · alarms] --> Map
    Modules[Specialist module overlays<br/>e.g. Polaris position lines] --> Map
    Map --> View[Shared production map viewport]
    Base -.->|Never authoritative| Guard[Purpose and provenance boundary]
    Charts --> Guard
    Ops --> Guard
    Modules --> Guard
```

The diagram represents logical data boundaries, not separate runtime processes. The purpose/provenance boundary must be enforced in provider contracts and presentation; visual co-location must not imply equal authority.

#### OpenWaters assessment and restrictions

OpenWaters Seamap and Seascape are technically compatible with MapLibre styles/tiles. For Azimute One, **Seamap is the intended default contextual map composition**; Seascape is its bathymetry product and can also be consumed independently when composing a custom style. Seamap combines bathymetry with a broader set of land and nautical-context layers. Their published documentation explicitly states that they are **not for navigational use**:
- Seamap's seamarks are derived from crowd-sourced OpenStreetMap data and may be missing, outdated or incorrect; the data is not reviewed by a hydrographic authority.
- Seascape's bathymetry is assembled from sources with different ages, resolutions and datums. Depths are not generally reduced to chart datum or corrected for tide/water level, and gridded bathymetry omits hazards represented on official charts.
- Open Waters' Terms of Use (effective 18 December 2026) state that none of its hosted services are for navigation and must not be relied on for vessel, person or property safety. They also disclaim accuracy, completeness, currency and service availability.

Accordingly, OpenWaters data must not be used by Azimute One for route calculation, hazard detection, safety-contour decisions, under-keel clearance, position fixing, alarm evaluation or any other safety-relevant navigation decision. If displayed, it must be visibly identified as contextual information and carry the applicable "not for navigation" warning. It must never be styled or described in a way that implies official chart status.

The hosted-service terms additionally state:
- Non-commercial API use is free within published limits; commercial use requires a paid plan, qualifying contributor access or explicit permission.
- Software making API requests must identify itself using the required User-Agent policy. Browser pages do not require this.
- Data credits must be shown wherever service data is displayed.
- The terms govern hosted access, while the code and each underlying dataset retain their own licences and conditions.
- Hosted services are provided without an uptime commitment unless a separate written agreement says otherwise.

The current Open Waters Seamap and Seascape pages identify ODbL obligations for their published tile compilations, including attribution; each underlying source may impose additional conditions. Source-specific restrictions must be checked before offline packaging or redistribution. The Seamap repository and published project materials have described tile licensing differently over time; the project must resolve the applicable licence for the exact artefact/version before redistributing derived data. No tile archive or derived database should be bundled or republished until that review is complete.

**Proposed decision for this architecture:** OpenWaters Seamap is the **default contextual cartography provider and baseline presentation** for Azimute One. The default configuration should select the Seamap style, while preserving the ability for each deployment to override the base provider, replace individual component layers, or use Seascape independently in a custom composition. Authoritative navigational chart providers remain deployment-specific and independent of this baseline. OpenWaters is excluded from the authoritative navigational chart layer and from all safety-related calculations. However, the product must not integrate or enable the OpenWaters service until Open Waters provides written clarification that this specific display-only, non-authoritative use inside a marine navigation product is permitted. This is an activation/release gate, not a change to the intended default architecture. If permission is refused or cannot be obtained, the affected deployment must select a permitted alternative. The navigation core, chart providers and operational overlays must never depend on OpenWaters.

#### Offline and fallback strategy

The architecture must not depend on OpenWaters hosted endpoints being reachable. The default Seamap provider must be replaceable per deployment, and its component layers must be independently configurable where the provider supports it. The base-map provider contract must support a local/offline dataset where the selected source's licences permit it, while authoritative charts remain independently installed and managed. A hosted tile cache is not automatically a lawful or complete offline chart package.

Fallback candidates include independently licensed general-purpose base maps and locally packaged datasets whose source licences permit the intended use. Authoritative chart coverage must come from separately validated chart providers; the absence of a base seascape must not disable chart rendering or navigation overlays.

### Chart service and chart viewport

Use a navigational-chart provider/engine boundary so the application can evaluate and potentially replace the underlying chart implementation without rewriting the base seascape, route management, instrument panels, operational overlays, or the overall UI. Base cartography and chart portrayal are separate responsibilities.

**Target platforms:** Linux on ARM64/aarch64 and x86-64/AMD64. Validate both during feasibility work; do not let a Raspberry Pi-specific dependency leak into the shared application layer.

**Candidate technologies to evaluate, not yet selected:**
- **MapLibre GL JS** for map viewport interactions and overlays. Do not assume it alone provides full marine chart format support or nautical portrayal.
- **GDAL/OGR and PROJ** for geospatial data access and coordinate transformations where appropriate.
- **SQLite** and suitable tile formats for local chart catalogues, metadata, and caching.
- Existing chart-rendering code such as the **OpenCPN chart subsystem**, subject to a feasibility review of integration complexity, dependencies, target-platform performance, and licensing.

Raster formats to investigate include KAP/BSB and GeoTIFF, alongside practical offline tile packaging such as MBTiles where suitable. Vector ENC support requires more than drawing features: S-57 data ingestion and S-52 portrayal rules, including scale-dependent display and safety-relevant features, need explicit evaluation. S-63 encrypted chart support is a separate technical and licensing milestone.

**OpenCPN chart compatibility is a product requirement.** The project is willing to distribute under GPLv2+ if reusing OpenCPN chart components proves sufficiently valuable to justify the technical and maintenance trade-off; this is conditional and does not preselect the production engine or licence before component-level review. The goal is to let users reuse existing chart directories and datasets without unnecessary duplication or conversion. Format names alone do not prove compatibility: the chart engine, portrayal, projections, plugins, encryption, licensing, and vendor restrictions all matter.

The feasibility assessment should compare OpenCPN reuse against independent permissively licensed engines/libraries, including the cost and consequences of GPLv2+ distribution. It should classify each candidate format as: (1) supported through a reusable engine or library, (2) supported through an adapter or port, (3) dependent on a vendor-authorized integration, or (4) unsupported/deferred with the reason documented. Priority candidates include BSB/KAP raster charts, S-57 ENC with appropriate S-52 portrayal, GeoTIFF, MBTiles where suitable, and commonly used OpenCPN legacy or plugin-provided chart sources. CM93, S-63, O-Charts, NV, and other proprietary/encrypted formats require individual technical and legal review; no compatibility promise should be made before validation.

Chart import should ideally reference user-selected chart directories rather than copy large collections. The application should index chart coverage and metadata, report unsupported datasets clearly, and preserve the original files. The project must not claim support for a chart format until its rendering, portrayal, coordinate handling, and licensing have been validated.

The navigational-chart boundary is distinct from the base-map provider contract. Azimute One owns the chart catalogue, source references, selection and composition policy; format adapters inspect and manage datasets; a format-appropriate portrayal engine owns chart decoding and portrayal. S-57 rendering must not be treated as complete without S-52 portrayal. The exact bridge between the chart renderer and MapLibre (or a dedicated chart canvas/process) remains open until Phase 0 validates projection alignment and performance. See [Navigational Chart Provider and Portrayal Boundary](navigational-chart-provider-contract.md), [Chart Compatibility Matrix](chart-compatibility-matrix.md) and [ADR-0003](adr/0003-independent-chart-provider-and-portrayal.md).

### Navigation core

A small, well-tested calculation module/service for functions that benefit from a clean boundary and deterministic tests, such as route geometry, cross-track error, distance/bearing, ETA, and relevant navigation-state calculations.

C++ is a candidate for performance-sensitive native functionality, but it should not be used by default for every calculation. Simple calculations may be better kept in TypeScript initially if testing and performance support that choice.

### Persistence

**Candidate:** SQLite for application-owned state, including:
- Routes, waypoints, and tracks.
- User settings and device configuration references.
- Chart catalogue metadata and import status.
- Application state that must survive restarts.

Large chart datasets should be managed separately from the application database. Cache data should be regenerable and should not be treated as the sole copy of important user data.

### Track recorder and alarm evaluation

Track recording and alarm evaluation should have service/API boundaries independent of the visual components. Loss or restart of the UI must not be allowed to silently suppress an alarm that the application claims to evaluate independently.

The exact process boundaries and alarm guarantees require validation during the prototype stage.

### Architecture diagrams

These diagrams communicate the proposed boundaries and flows; they are conceptual, not a finalized deployment specification. The chart-engine choice and exact process boundaries remain open until the feasibility phase.

#### Logical component view

```mermaid
flowchart TB
    Users[Helmspersons / connected devices] --> Clients[Browser clients<br/>Chart table · tablet · phone]
    Clients <--> UI[Responsive UI<br/>React + TypeScript]
    UI <--> API[Onboard Navigation API<br/>HTTP + WebSocket]

    API <--> Core[Navigation core<br/>Routes, geometry, ETA]
    API <--> Store[(Application state<br/>SQLite)]
    API <--> Charts[Chart service<br/>Chart adapter boundary]
    Charts --> Datasets[(Offline chart datasets)]
    Charts --> Cache[(Regenerable render cache)]

    Marine[Onboard instruments<br/>GNSS · heading · depth · wind · AIS]
    Marine --> SK[Signal K Server<br/>and protocol adapters]
    SK --> API

    API --> Recorder[Track recorder]
    API --> Alarms[Alarm evaluation]

    classDef candidate stroke-dasharray: 5 5
    class Charts,Core,Recorder,Alarms candidate
```

The UI talks to the application through stable APIs. Marine data arrives through Signal K and protocol adapters; chart rendering is isolated behind an adapter so the underlying engine can be changed after evaluation. Dashed outlines indicate components whose final boundaries are still provisional.

#### Live-data flow

```mermaid
sequenceDiagram
    participant Sensors as Onboard instruments
    participant SK as Signal K / adapters
    participant API as Navigation API
    participant Core as Navigation core
    participant UI as Touchscreen UI
    participant Alarm as Alarm evaluation

    Sensors->>SK: Measurements and updates
    SK->>API: Normalized values + available metadata
    API->>API: Validate and track freshness
    API->>UI: Stream vessel state and status
    API->>Core: Relevant navigation state
    Core-->>API: Derived navigation values
    API->>UI: Updated values and validity
    API->>Alarm: State changes and thresholds
    Alarm-->>API: Alarm events
    API-->>UI: Alarm status and notifications
```

The sequence is illustrative. Exact interfaces and whether alarm evaluation runs in a separate process are decisions for the prototype. Values should retain timestamps, source information where available, and validity/freshness so missing or stale data is not presented as current.

#### Raspberry Pi appliance view

```mermaid
flowchart TB
    subgraph Device["Raspberry Pi 5 appliance"]
        Display[7–10 inch touchscreen]
        Kiosk[Chromium kiosk]
        UI[Responsive web UI<br/>multiple browser clients]
        API[Local navigation API<br/>shared authoritative state]
        SK[Signal K and data adapters]
        Chart[Chart service]
        Core[Navigation calculations]
        DB[(SQLite application data)]
        Charts[(Local chart datasets)]
        Cache[(Regenerable cache)]
        Logs[(Logs and diagnostics)]
        OS[Linux base + systemd]
        Update[Controlled update and rollback]
    end

    Display <--> Kiosk
    Kiosk --> UI
    UI <--> API
    API <--> SK
    API <--> Chart
    API <--> Core
    API <--> DB
    Chart --> Charts
    Chart --> Cache
    OS -. supervises .-> Kiosk
    OS -. supervises .-> API
    OS -. supervises .-> SK
    OS -. supervises .-> Chart
    API --> Logs
    Update --> OS
```

The appliance is intended to work locally without a cloud dependency. Persistent user data and installed charts are kept separate from regenerable cache and versioned application releases. The precise service split, update mechanism, and storage layout will be validated during appliance hardening.

---

## 5. Conceptual repository structure

This is a proposed future layout for discussion only. **Do not create this project skeleton yet.** The immediate deliverable is architecture documentation and feasibility decisions.

```text
Azimute-One/
├── apps/
│   ├── helm-ui/                 # React + TypeScript + Vite
│   ├── navigation-api/          # Local HTTP and streaming API
│   └── setup-ui/                # Device, network, and chart setup
├── libs/
│   ├── ui-design-system/
│   ├── chart-viewport/
│   ├── chart-overlays/
│   ├── marine-types/
│   ├── navigation-client/
│   └── test-fixtures/
├── services/
│   ├── navigation-core/         # Only where native code is justified
│   ├── chart-service/           # Catalogue and chart-engine adapters
│   ├── track-recorder/
│   └── alarm-service/
├── integrations/
│   ├── signalk/
│   ├── nmea0183/
│   ├── gnss/
│   └── ais/
├── packages/
│   ├── api-contracts/
│   ├── navigation-math/
│   └── config-schema/
├── os/
│   ├── image/
│   ├── systemd/
│   ├── kiosk/
│   ├── networking/
│   ├── security/
│   └── updates/
├── simulator/
│   ├── nmea-replay/
│   ├── ais-replay/
│   └── voyage-scenarios/
├── tests/
│   ├── integration/
│   ├── hardware/
│   ├── performance/
│   └── acceptance/
├── docs/
│   └── architecture/
│       └── vision.md
├── nx.json
├── pnpm-workspace.yaml
├── package.json
└── README.md
```

Potential tooling includes Nx and pnpm for the TypeScript workspace, with CMake only if native C++ components are introduced. This tooling is provisional until the chart-engine proof of concept has been completed.

## 6. Data and interface contracts

The following interfaces are proposed:
- **Marine data:** Signal K APIs and streaming updates, with explicit source/timestamp/validity semantics.
- **Application API:** HTTP for durable operations such as routes, configuration, and chart imports.
- **Live application state:** WebSocket or a comparable local event stream for vessel state, AIS updates, and alarms.
- **Chart adapter:** a documented interface for opening datasets, querying metadata, rendering the viewport, and reporting unsupported or invalid chart content.
- **Storage boundary:** application-owned data through a persistence layer; no direct database access from UI components.

A normalized vessel-state model should distinguish at least value, timestamp, source where known, and validity/freshness. The precise schema should be designed alongside the first working data integration, not frozen prematurely.

## 7. Appliance and operating-system strategy

**Candidate base:** 64-bit Raspberry Pi OS Lite or another appropriately supported Debian-based image, with a controlled Chromium kiosk for the local UI and systemd-managed services.

Design considerations:
- Start and recover services predictably after boot.
- Keep user data and chart data separate from versioned application releases.
- Provide diagnostics without requiring an internet connection.
- Use storage appropriate for continuous writes and consider SSD options.
- Monitor temperature, storage capacity, and service health.
- Validate behaviour during brownouts and abrupt power loss.
- Use versioned releases with integrity checks, health checks, and a rollback path.
- Avoid unattended OS upgrades until a tested update and recovery process exists.

Illustrative data locations, subject to the final packaging approach:

```text
/opt/azimute-one/              # Versioned application releases
/etc/azimute-one/              # Device configuration
/var/lib/azimute-one/          # Database and persistent state
/var/lib/azimute-one/charts/   # Installed chart datasets
/var/cache/azimute-one/        # Regenerable caches
/var/log/azimute-one/          # Diagnostic logs
```

An A/B-style release strategy is one option: validate a new release, switch the active version, run health checks, and revert if the essential services fail. The exact mechanism should be chosen after the first appliance prototype.

### Container deployment approach

Docker is the preferred initial packaging direction for reproducible deployment across ARM64 and x86-64. Use multi-architecture images where dependencies support them and Docker Compose to coordinate the onboard services. Maintain a shared deployment definition with small platform-specific overrides only where needed.

Start with a small set of containers: the UI/static web server, Azimute One API/application service, and Signal K if it is deployed as a separate service. Add separate containers for integrations or chart components only when their dependencies, permissions, release lifecycle, or failure isolation justify the extra boundary. Do not split every logical module into a network service by default, and do not introduce Kubernetes for the initial single-computer appliance.

Use persistent host directories or named volumes for application data, configuration, chart datasets, and required logs; container replacement must not erase them. Treat caches as regenerable. Hardware-facing integrations must document device permissions and reconnection behaviour, and networking must be tested for serial, TCP/UDP, multicast, and broadcast requirements. Build and test ARM64 and x86-64 images in CI, and ensure installation, startup, operation, and recovery do not require internet access once images and updates are available locally.

Containers improve packaging and isolation but do not by themselves provide navigation safety, service-level availability, or guaranteed recovery. Health checks, logging, backup/restore, update validation, and rollback remain explicit appliance responsibilities.

## 8. Testing strategy

Testing must cover both ordinary behaviour and failures.

- **Unit tests:** navigation math, coordinate transformations, data validation, configuration, and alarm conditions.
- **Chart tests:** known geographic fixtures, coordinate reference systems, scale changes, chart boundaries, and supported-feature portrayal.
- **Replay tests:** recorded or synthetic NMEA/Signal K and AIS streams with deterministic scenarios.
- **Integration tests:** sensor loss, stale data, malformed input, reconnects, API restarts, and persistence recovery.
- **Hardware tests:** rendering responsiveness on the target Raspberry Pi and display, sustained operation, temperature, and storage behaviour.
- **Appliance tests:** boot/reboot, interrupted updates, power loss, low disk space, backup/restore, and rollback.
- **Acceptance tests:** verify expected behaviour using documented scenarios and independent checks for important navigation calculations.

Performance targets should be measured and agreed on after the target hardware and chart engine are selected.

## 9. Delivery roadmap

### Phase 0 — Chart and integration feasibility

Before building the application skeleton:
1. Create a chart compatibility inventory based on the formats and chart sources OpenCPN users are likely to already have.
2. Test real sample datasets for priority raster and vector formats on the target Raspberry Pi/display; evaluate S-57 ingestion and S-52 portrayal rather than treating vector decoding alone as sufficient.
3. Investigate OpenCPN chart subsystem and plugin reuse, dependencies, integration cost, licences, and whether chart directories can be reused without conversion or duplication.
4. Create an integration inventory for marine protocols and hardware-facing features. Prefer Signal K as the standard marine-data integration boundary, and investigate OpenCPN/Signal K source implementations, drivers, protocol adapters, simulators, recorded data, and test fixtures.
5. For each integration, document supported models/protocols, ARM64/Raspberry Pi suitability, reuse approach, licence and vendor restrictions, test assets, and what still requires physical hardware.
6. Benchmark chart pan/zoom, memory, startup, and representative live-data replay.
7. Record decisions, rejected alternatives, compatibility gaps, and hardware dependencies in Architecture Decision Records (ADRs).

**Exit criterion:** a documented chart compatibility matrix and integration feasibility inventory, plus a working chart proof of concept on the target hardware. Any unsupported chart or hardware integration must have an explicit reason and an agreed disposition.

### Phase 1 — UI foundation

- Establish the TypeScript workspace only after Phase 0.
- Build the touchscreen layout and chart viewport.
- Show a simulated vessel position and basic overlays.
- Add pan, zoom, recentering, and day/night presentation.
- Establish accessible interaction patterns for use at sea.

### Phase 2 — Marine data

- Integrate Signal K.
- Display available GNSS, SOG/COG, heading, depth, wind, and AIS data.
- Surface missing, invalid, and stale values.
- Add replay-based integration tests.

### Phase 3 — Navigation features and chart correctness

- Add routes, waypoints, and track recording.
- Implement and test cross-track error and ETA.
- Introduce selected alarms, including relevant position/anchor and man-overboard workflows, with careful attention to their limitations.
- Complete the agreed chart-format and portrayal work.
- Test with replay scenarios and independent geographic references.

### Phase 4 — Appliance hardening

- Build a reproducible OS image and kiosk experience.
- Add device setup, diagnostics, persistent storage, and backup/restore.
- Implement controlled updates and rollback.
- Test power interruption, storage exhaustion, temperature, and long-duration operation.

These estimates and phase boundaries are provisional; the chart-engine feasibility work should inform the detailed plan.

## 10. Open decisions

1. Which chart engine can meet raster and vector requirements on the target hardware without excessive integration cost?
2. What chart formats are required for the first usable release, and what are the licensing constraints for each data source?
3. Is OpenCPN subsystem reuse technically and legally appropriate for this project?
4. Which Raspberry Pi OS/base image and release-update strategy provide the best maintainability?
5. Which services need separate processes for reliability, and which can initially be combined?
6. What are the minimum acceptable performance targets for chart pan/zoom, startup, live-data updates, and the expected number of simultaneous clients?
7. What authentication model and authorization levels are required for viewing, route editing, alarm acknowledgement, and future autopilot control?
8. How should concurrent state-changing operations be handled when multiple clients edit shared navigation data?
9. What backup, recovery, and alarm guarantees can be realistically validated in the initial appliance?

Each significant decision should be captured as an ADR under `docs/architecture/adr/` once that documentation structure is established.

## 11. Safety, licensing, and project status

Azimute One is an early-stage project. Until it has been rigorously tested and its limitations clearly documented, it must be treated as supplementary navigation equipment—not as a replacement for certified equipment, official chart requirements, or prudent seamanship.

Software licences and chart/data rights are separate questions. The project must review and comply with the licences of any reused code and must not assume that publicly accessible chart data is free to redistribute or use without restriction.
