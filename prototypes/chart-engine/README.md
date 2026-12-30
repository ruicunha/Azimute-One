
## OpenWaters local gateway (initial transport implementation)

The prototype now includes a loopback gateway for OpenWaters Seamap/Seascape requests. OpenWaters requires an identifying `User-Agent` on software tile requests, which browser JavaScript cannot set directly. Start the gateway in a second terminal:

```bash
npm run gateway
```

It listens on `127.0.0.1:8787` and forwards only HTTPS requests to the Seamap and Seascape path prefixes on `tiles.openwaters.io`, adding `Azimute-One/<version> (+<contact-url>)`. Configure `AZIMUTE_ONE_VERSION` and `AZIMUTE_ONE_CONTACT` as documented in [the gateway design](../../docs/architecture/openwaters-local-gateway.md).

This first increment implements and tests the gateway boundary; it does not yet activate the OpenWaters style in the map UI. The style must be loaded only through a MapLibre `transformRequest` transport hook, leaving the original style JSON unchanged. The static GitHub Pages demo cannot use the loopback gateway. OpenWaters remains contextual-only and must never be used for navigation or safety decisions.
