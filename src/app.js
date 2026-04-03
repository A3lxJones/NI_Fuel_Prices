import { STATIONS } from "./stations.js";
import { findNearbyStationsAdaptive, getPriceExtremes, normalizePostcode } from "./fuel-utils.js";
import { fetchLiveStations, fetchLocalLiveSnapshot } from "./live-fuel.js";
import { mergeCatalogWithLive } from "./station-merge.js";
import { applyEstimatedPrices } from "./price-estimation.js";

const form = document.querySelector("#postcode-form");
const postcodeInput = document.querySelector("#postcode");
const status = document.querySelector("#status");
const estimateWarning = document.querySelector("#estimate-warning");
const resultsBody = document.querySelector("#results-body");
const summary = document.querySelector("#summary");

const cheapestPetrol = document.querySelector("#cheapest-petrol");
const priciestPetrol = document.querySelector("#priciest-petrol");
const cheapestDiesel = document.querySelector("#cheapest-diesel");
const priciestDiesel = document.querySelector("#priciest-diesel");

let cachedLiveStations = null;
let cachedCatalogStations = null;

function formatStationPrice(station, fuelType) {
  const estimated = station[`${fuelType}Estimated`];
  const label = formatFuelValue(station[fuelType], estimated);
  return `${station.name} (${station.town}) - ${label}p/L`;
}

function formatFuelValue(value, estimated = false) {
  if (!Number.isFinite(value)) {
    return "N/A";
  }

  const valueLabel = value.toFixed(1);
  return estimated ? `~${valueLabel} (est.)` : valueLabel;
}

function renderTable(stations) {
  if (!stations.length) {
    resultsBody.innerHTML = `<tr><td colspan="7">No nearby stations found within 10 miles.</td></tr>`;
    return;
  }

  resultsBody.innerHTML = stations
    .map(
      (station) => `
      <tr>
        <td>${station.name}</td>
        <td>${station.town}</td>
        <td class="location-cell">${station.lat.toFixed(4)}, ${station.lng.toFixed(4)}</td>
        <td>${station.distanceMiles.toFixed(1)} miles</td>
        <td>${formatFuelValue(station.petrol, station.petrolEstimated)}</td>
        <td>${formatFuelValue(station.diesel, station.dieselEstimated)}</td>
        <td>${station.source ?? "Local sample"}</td>
      </tr>
    `,
    )
    .join("");
}

async function getStationsForSearch() {
  if (cachedLiveStations?.length || cachedCatalogStations?.length) {
    const combinedStations = mergeCatalogWithLive(cachedCatalogStations ?? [], cachedLiveStations ?? []);
    return { stations: combinedStations, sourceMessage: "live prices + NI station catalogue" };
  }

  try {
    const catalogResponse = await fetch("./data/all-ni-stations.json", { cache: "no-store" });
    if (catalogResponse.ok) {
      const catalogPayload = await catalogResponse.json();
      if (Array.isArray(catalogPayload?.stations)) {
        cachedCatalogStations = catalogPayload.stations;
      }
    }
  } catch {
    // Continue; catalogue is optional fallback coverage.
  }

  try {
    const snapshot = await fetchLocalLiveSnapshot();
    cachedLiveStations = snapshot.stations;
    const combinedStations = mergeCatalogWithLive(cachedCatalogStations ?? [], snapshot.stations);

    if (snapshot.generatedAt) {
      const generatedDate = new Date(snapshot.generatedAt);
      const generatedLabel = Number.isNaN(generatedDate.getTime())
        ? "live prices + NI station catalogue"
        : `live prices + NI station catalogue (${generatedDate.toLocaleString("en-GB")})`;

      return { stations: combinedStations, sourceMessage: generatedLabel };
    }

    return { stations: combinedStations, sourceMessage: "live prices + NI station catalogue" };
  } catch {
    // Fall through to direct browser fetch attempt.
  }

  try {
    const liveStations = await fetchLiveStations();
    cachedLiveStations = liveStations;
    const combinedStations = mergeCatalogWithLive(cachedCatalogStations ?? [], liveStations);
    return { stations: combinedStations, sourceMessage: "live prices + NI station catalogue (direct)" };
  } catch {
    if (cachedCatalogStations?.length) {
      return {
        stations: cachedCatalogStations,
        sourceMessage: "NI station catalogue (no live prices available)",
      };
    }

    return { stations: STATIONS, sourceMessage: "local sample data (live feeds unavailable)" };
  }
}

function renderSummary(stations) {
  const petrol = getPriceExtremes(stations, "petrol");
  const diesel = getPriceExtremes(stations, "diesel");

  if (!petrol.cheapest || !petrol.priciest || !diesel.cheapest || !diesel.priciest) {
    summary.classList.add("hidden");
    return;
  }

  cheapestPetrol.textContent = formatStationPrice(petrol.cheapest, "petrol");
  priciestPetrol.textContent = formatStationPrice(petrol.priciest, "petrol");
  cheapestDiesel.textContent = formatStationPrice(diesel.cheapest, "diesel");
  priciestDiesel.textContent = formatStationPrice(diesel.priciest, "diesel");

  summary.classList.remove("hidden");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const postcode = normalizePostcode(postcodeInput.value);
  status.textContent = "Loading latest fuel data...";

  const { stations, sourceMessage } = await getStationsForSearch();
  const { error, matches, usedRadiusMiles } = findNearbyStationsAdaptive(postcode, stations, [5, 10]);

  if (error) {
    status.textContent = error;
    estimateWarning.classList.add("hidden");
    summary.classList.add("hidden");
    resultsBody.innerHTML = `<tr><td colspan="7">Please try another postcode.</td></tr>`;
    return;
  }

  const withEstimates = applyEstimatedPrices(matches, stations);
  const nearbyStations = withEstimates.stations;

  const pricedCount = nearbyStations.filter(
    (station) => Number.isFinite(station.petrol) || Number.isFinite(station.diesel),
  ).length;

  if (withEstimates.estimatedCount > 0) {
    estimateWarning.classList.remove("hidden");
  } else {
    estimateWarning.classList.add("hidden");
  }

  status.textContent = `Showing ${nearbyStations.length} station(s) within ${usedRadiusMiles} miles of ${postcode} using ${sourceMessage}. ${pricedCount} have live prices.`;
  renderTable(nearbyStations);
  renderSummary(nearbyStations);
});
