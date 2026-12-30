# OpenWaters local request gateway

**Status:** Initial implementation for the Phase 0 chart-engine prototype  
**Related:** EPIC #80, US #83, US #82 provider contract

## Purpose

OpenWaters requires software requests to `tiles.openwaters.io` to include an identifying `User-Agent` with the application name, version and author contact. Browser JavaScript cannot set this forbidden request header. The prototype therefore uses a small loopback HTTP gateway to make the upstream request from Node.js and add the required header.

The gateway is a transport adapter only. It does not own provider selection, cartographic composition, style content, navigation state or safety decisions.

## Preserve the atomic MapLibre style

The gateway does **not** fetch, parse, rewrite or re-serialize the Seamap style document. MapLibre's `transformRequest` hook should redirect requests whose original URL is on `https://tiles.openwaters.io` to the local gateway:

```ts
transformRequest: (url) => {
  const target = new URL(url);
  if (target.hostname !== 'tiles.openwaters.io') return { url };
  return {
    url: `${gatewayOrigin}/proxy?url=${encodeURIComponent(url)}`,
  };
},
```

This changes the transport destination at request time; the style document and its source/layer definitions remain unchanged. The hook must be applied to the MapLibre instance before loading the style.

The gateway allowlists HTTPS requests to the Seamap and Seascape path prefixes on the exact OpenWaters tile host. It rejects arbitrary hosts, ports, credentials, other paths, redirects, non-GET/HEAD methods and unapproved browser origins. It applies a timeout and a response-size limit, and preserves upstream cache metadata.

## Run

From `prototypes/chart-engine`:

```bash
npm run gateway
```

The service listens on `127.0.0.1:8787`. Configure:

- `AZIMUTE_ONE_VERSION` — application version used in User-Agent (default `0.1.0`).
- `AZIMUTE_ONE_CONTACT` — HTTP(S) author contact URL (default repository URL).
- `AZIMUTE_ONE_GATEWAY_HOST` — bind address (default loopback only).
- `AZIMUTE_ONE_GATEWAY_PORT` — listen port (default `8787`).

The default CORS allowlist is the Vite development origin at `localhost:5173` and `127.0.0.1:5173`. Do not expose this unauthenticated gateway on a LAN or public interface. If the host or port changes, configure the allowed origin list in the server factory before use.

Run deterministic tests with `npm test`. Tests use a stub upstream and do not call OpenWaters.

## Scope and limitations

- This gateway is a local development/technical-evaluation component, not a production deployment service.
- It currently supports Seamap and Seascape paths on `tiles.openwaters.io`; it intentionally does not proxy arbitrary glyph, sprite, font or third-party resources.
- The prototype's static GitHub Pages deployment cannot use this loopback gateway. The OpenWaters style must remain opt-in in local runs until a suitable native/runtime transport is selected.
- No offline tile extraction, mirroring or redistribution is implemented or authorised.
- The contextual-only and not-for-navigation restrictions remain absolute. Seamap/Seascape must never feed route calculation, hazard detection, safety contours, under-keel clearance, position fixing, alarm evaluation or other safety-related navigation decisions.
- The gateway does not make OpenWaters data more accurate, current, complete or suitable for navigation.

## Next validation

1. Connect the MapLibre prototype through `transformRequest`, leaving the style JSON untouched.
2. Confirm style, sprite, glyph and tile resource inventory; extend the allowlist only where the provider's published endpoints require it.
3. Verify visible OpenWaters and OpenStreetMap attribution and an explicit contextual/not-for-navigation warning in the UI.
4. Exercise failure, timeout, cache and reconnect behaviour.
5. Measure on Raspberry Pi 5/ARM64 and x86-64.
