export const RETAILER_FEEDS = [
  { name: "Ascona Group", url: "https://fuelprices.asconagroup.co.uk/newfuel.json" },
  { name: "Asda", url: "https://storelocator.asda.com/fuel_prices_data.json" },
  { name: "bp", url: "https://www.bp.com/en_gb/united-kingdom/home/fuelprices/fuel_prices_data.json" },
  { name: "Esso Tesco Alliance", url: "https://fuelprices.esso.co.uk/latestdata.json" },
  { name: "JET Retail UK", url: "https://jetlocal.co.uk/fuel_prices_data.json" },
  { name: "Karan Retail", url: "https://devapi.krlpos.com/integration/live_price/krl" },
  { name: "Morrisons", url: "https://www.morrisons.com/fuel-prices/fuel.json" },
  { name: "Moto", url: "https://moto-way.com/fuel-price/fuel_prices.json" },
  { name: "Motor Fuel Group", url: "https://fuel.motorfuelgroup.com/fuel_prices_data.json" },
  { name: "Rontec", url: "https://www.rontec-servicestations.co.uk/fuel-prices/data/fuel_prices_data.json" },
  { name: "Sainsbury's", url: "https://api.sainsburys.co.uk/v1/exports/latest/fuel_prices_data.json" },
  { name: "SGN", url: "https://www.sgnretail.uk/files/data/SGN_daily_fuel_prices.json" },
  { name: "Tesco", url: "https://www.tesco.com/fuel_prices/fuel_prices_data.json" },
];

function isNorthernIrelandPostcode(postcode) {
  return /^BT\d{1,2}\b/i.test((postcode ?? "").trim());
}

function isValidPrice(price) {
  return Number.isFinite(price) && price >= 90 && price <= 260;
}

function pickPetrolPrice(prices = {}) {
  const candidate = Number(prices.E10 ?? prices.E5);
  return isValidPrice(candidate) ? candidate : null;
}

function pickDieselPrice(prices = {}) {
  const candidate = Number(prices.B7 ?? prices.SDV);
  return isValidPrice(candidate) ? candidate : null;
}

function getTownFromAddress(address = "") {
  const segments = address
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  return segments.at(-1) ?? "Northern Ireland";
}

export function mapRetailerPayloadToStations(payload, retailerName) {
  const stationRows = Array.isArray(payload?.stations) ? payload.stations : [];

  return stationRows
    .filter((station) => isNorthernIrelandPostcode(station.postcode))
    .map((station) => {
      const petrol = pickPetrolPrice(station.prices);
      const diesel = pickDieselPrice(station.prices);
      const lat = Number(station.location?.latitude);
      const lng = Number(station.location?.longitude);

      if (!Number.isFinite(lat) || !Number.isFinite(lng) || (petrol === null && diesel === null)) {
        return null;
      }

      return {
        id: `${retailerName}-${station.site_id}`,
        name: `${retailerName} ${station.brand ?? "Fuel"}`,
        town: getTownFromAddress(station.address),
        lat,
        lng,
        petrol,
        diesel,
        source: retailerName,
      };
    })
    .filter(Boolean);
}

export async function fetchLocalLiveSnapshot() {
  const response = await fetch("./data/live-stations.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Local live snapshot returned ${response.status}`);
  }

  const payload = await response.json();
  const stations = Array.isArray(payload?.stations) ? payload.stations : [];

  if (!stations.length) {
    throw new Error("Local live snapshot has no stations.");
  }

  return {
    stations,
    generatedAt: payload.generatedAt ?? null,
  };
}

export async function fetchLiveStations() {
  const settled = await Promise.allSettled(
    RETAILER_FEEDS.map(async (feed) => {
      const response = await fetch(feed.url, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`${feed.name} feed returned ${response.status}`);
      }

      const payload = await response.json();
      return mapRetailerPayloadToStations(payload, feed.name);
    }),
  );

  const stations = settled
    .filter((result) => result.status === "fulfilled")
    .flatMap((result) => result.value);

  if (!stations.length) {
    throw new Error("Live fuel feeds are currently unavailable.");
  }

  return stations;
}
