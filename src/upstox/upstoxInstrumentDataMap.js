// In-memory store for Upstox instrument data — mirrors UpstoxInstrumentDataMap.java
const instruments = {}; // key: tradingSymbol.toUpperCase() -> instrument object

function updateInstruments(list) {
  for (const key of Object.keys(instruments)) delete instruments[key];
  for (const ins of list) {
    if (ins.tradingSymbol) {
      instruments[ins.tradingSymbol.toUpperCase()] = ins;
    }
  }
}

function getBySymbol(tradingSymbol) {
  return instruments[tradingSymbol.toUpperCase()] || null;
}

function getInstrumentKey(tradingSymbol) {
  const ins = instruments[tradingSymbol.toUpperCase()];
  if (!ins) throw new Error(`Symbol not found: '${tradingSymbol}'`);
  return ins.instrumentKey;
}

function getAllInstrumentKeys() {
  return Object.values(instruments)
    .map((i) => i.instrumentKey)
    .join(',');
}

function getAll() {
  return instruments;
}

module.exports = { updateInstruments, getBySymbol, getInstrumentKey, getAllInstrumentKeys, getAll };
