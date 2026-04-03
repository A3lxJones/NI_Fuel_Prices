# Northern Ireland Fuel Prices (Static HTML)

A simple static web page that lets you enter a Northern Ireland postcode and see:

- nearby fuel stations (sample data)
- cheapest and most expensive petrol nearby
- cheapest and most expensive diesel nearby
- source of each station price (live feed or local sample)
- stations without live prices are still included from OpenStreetMap NI catalogue
- stations without live prices can show **estimated prices** (labelled `~... (est.)`) with an
  on-screen warning

## Notes

- The app now combines:
  - **live price feeds** from multiple participating UK retailers
  - an **all NI fuel-station location catalogue** from OpenStreetMap (Overpass)
- This gives broad station coverage in NI; stations with no live feed still appear with `N/A`
  prices or clearly-labelled estimated prices.
- To avoid browser cross-origin blocking, run `npm run update:data` to generate a same-origin live
  snapshot in `data/live-stations.json` and NI catalogue in `data/all-ni-stations.json`.
- If live feeds fail or are blocked, it gracefully falls back to **local sample station data** in
  `src/stations.js`.
- Postcode lookup is based on **BT district centroids** in `src/postcode-centroids.js`.
- Nearby is defined as stations within **20 miles**.
- Live feed parser is in `src/live-fuel.js`.

## Run locally

Refresh live snapshot data first:

```bash
npm run update:data
```

Or refresh each source separately:

```bash
npm run update:live
npm run update:stations
```

Then run any static server. Example:

```bash
python3 -m http.server 5500
```

Then open `http://localhost:5500` in your browser.

## Run tests

```bash
npm test
```

## Project structure

- `index.html` – page markup
- `styles.css` – styling
- `src/app.js` – browser UI logic
- `src/fuel-utils.js` – postcode + distance + price utility functions
- `src/live-fuel.js` – live retailer feed fetch + normalization
- `src/station-merge.js` – merges all NI stations with live-price stations
- `scripts/update-live-data.mjs` – builds `data/live-stations.json` from live retailer feeds
- `scripts/update-ni-stations.mjs` – builds `data/all-ni-stations.json` from OpenStreetMap Overpass
- `src/stations.js` – sample fuel station data
- `src/postcode-centroids.js` – postcode district coordinate lookup
- `tests/fuel-utils.test.js` – tests for core logic
- `tests/live-fuel.test.js` – tests for live feed normalization
- `tests/station-merge.test.js` – tests for station catalogue + live merge behavior
