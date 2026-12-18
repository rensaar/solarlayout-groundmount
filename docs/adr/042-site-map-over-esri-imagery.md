# 042. The site map over Esri World Imagery, with a key in the browser for now

- Status: Accepted
- Date: 18 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: none

## Context and problem statement

The web app shows a site's plots and obstacles over satellite imagery, so an engineer can see that a file landed in the right place and what lies around it. The map component in `@rensaar/ui` draws the shapes with MapLibre GL JS and takes the imagery from the app; the library holds no key. This ADR answers which imagery the app uses, how the browser is allowed to fetch it, and what the app does without it. It records decision 2 of issue #28.

## Decision drivers

- Engineers judge a site against what is on the ground, so the imagery must be clear at Indian sites.
- The provider has known prices and terms, and is already in production at Rensaar.
- A site's boundary stays in the platform: the provider receives tile requests only (A11).
- A fresh clone, the tests and continuous integration run with no account and no network.
- The imagery can be swapped for another provider without changing the screens.

## Considered options

1. Esri World Imagery through Arun Patra's ArcGIS Location Platform account, with an API key in the browser, limited to the platform's web addresses.
2. The same imagery, with short-lived basemap session tokens that the backend issues.
3. Amazon Location Service.

## Decision outcome

Chosen option: "Esri World Imagery with an API key in the browser", because Esri is already in production with a known price and terms, and the rooftop app has shown the setup working. Amazon Location lost because nothing at Rensaar uses it yet. Basemap session tokens are the better long-term answer, as set out below, and are not built in phase 5.

How the app uses it:

- The key comes from `NEXT_PUBLIC_ESRI_API_KEY`. Next.js puts it in the page at build time, so it is visible to anyone who opens the page. `.env.example` lists the name with an empty value.
- The key has the basemap privilege only, and is limited to the platform's web addresses. Locally those are `localhost` on ports 3000 and 3100.
- The app gives the map 1 imagery source: Esri World Imagery as raster tiles, 256 pixels a side, to zoom 19. The source sits behind 1 provider in the web app, so another provider changes 1 file.
- Only tile requests reach Esri. They name a tile, never a site or a shape.
- The map component shows Esri's attribution, word for word, whenever imagery is on.
- Without a key the map is the plain ground, and the shapes, lists and figures work as before.
- In browser tests, every request to Esri's tile host is answered with a tile that the tests draw themselves. Esri's tiles may not be stored, so it is never a copy of one.

### Consequences

Good:

- The map works today with a key that already exists, at a known price.
- No account is needed to develop, test or review the app.
- Swapping the provider touches the provider file only.

Bad:

- The key is in the browser. Esri rejects requests from other web addresses, but a web address is a header that a script outside a browser can set, and the imagery host answered without one in 1 test of the rooftop app. So the limit may not hold, and the key could be used elsewhere, against Arun's account. We contain it by giving the key the basemap privilege only, by watching its use in the ArcGIS Location Platform dashboard, and by replacing the key if its use grows without the platform's.
- A key that leaks lasts until someone replaces it.

### The alternative to build next: basemap session tokens

Esri's basemap sessions give a token that lasts up to 12 hours and reaches 1 basemap service and 1 style family. The backend would hold the API key, start a session, and give the browser the session token; the browser would ask again when it ends. A leaked token then expires within a day, and the API key never reaches the browser. It costs an endpoint, a cache for the token, and a refresh in the web app. It is worth building before the platform has customers outside Rensaar, or sooner if the key's use shows traffic that is not ours. That change needs its own ADR, which supersedes this one.

### Confirmation

- The browser tests check that the map's tiles come from the drawn test tile, and that no request to Esri carries anything but a tile's address.
- A review of `web/` checks that `NEXT_PUBLIC_ESRI_API_KEY` is read in the imagery provider only.

## More information

- [The architecture document](../architecture/software-architecture.md), phase 5: "the raw file shown on the map".
- Issue #28, decision 2 (approved by Arun Patra, 17 Dec 2026) and decision 3 (the map component in `@rensaar/ui`).
- [ADR 035](035-web-design-system-and-clerk-look.md): the web app builds from `@rensaar/ui`.
- Site model, assumption A11: the map provider receives tile requests only.
- Esri: [create an API key](https://developers.arcgis.com/documentation/security-and-authentication/api-key-authentication/tutorials/create-an-api-key/location-platform/), [basemap sessions with MapLibre](https://developers.arcgis.com/maplibre-gl-js/maps/how-to-display-a-map-with-a-basemap-session/create-an-api-key/), [basemap usage](https://developers.arcgis.com/documentation/mapping-and-location-services/mapping/basemaps/basemap-usage-styles/).
