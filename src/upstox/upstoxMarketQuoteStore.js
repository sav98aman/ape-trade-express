// In-memory store for full market quotes — mirrors UpstoxInstrumentMarketFullQuote.java
const quotes = {}; // key: tradingSymbol -> quote object

function update(tradingSymbol, quoteData) {
  quotes[tradingSymbol] = quoteData;
}

function get(tradingSymbol) {
  return quotes[tradingSymbol] || null;
}

function getAll() {
  return quotes;
}

module.exports = { update, get, getAll };
