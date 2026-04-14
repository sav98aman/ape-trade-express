const instrumentDataMap = require('./upstoxInstrumentDataMap');

function getCompleteSymbols(page = 0, size = 10, sortBy = 'symbol', sortDirection = 'asc') {
  let list = Object.values(instrumentDataMap.getAll()).map((ins) => ({
    symbol: ins.tradingSymbol,
    companyName: ins.name,
    instrumentKey: ins.instrumentKey,
    isFno: false,
    expirys: null,
    strikes: null,
  }));

  list.sort((a, b) => {
    const field = sortBy.toLowerCase() === 'companyname' ? 'companyName' : 'symbol';
    const aVal = (a[field] || '').toLowerCase();
    const bVal = (b[field] || '').toLowerCase();
    const cmp = aVal.localeCompare(bVal);
    return sortDirection.toLowerCase() === 'desc' ? -cmp : cmp;
  });

  return list.slice(page * size, page * size + size);
}

function getSymbolDetails(tradingSymbol) {
  const ins = instrumentDataMap.getBySymbol(tradingSymbol);
  if (!ins) return null;
  return { symbol: ins.tradingSymbol, companyName: ins.name, instrumentKey: ins.instrumentKey };
}

function searchSymbols(query, limit = 10) {
  const lower = query.toLowerCase();
  return Object.values(instrumentDataMap.getAll())
    .filter(
      (ins) =>
        (ins.tradingSymbol && ins.tradingSymbol.toLowerCase().includes(lower)) ||
        (ins.name && ins.name.toLowerCase().includes(lower))
    )
    .slice(0, limit)
    .map((ins) => ({ symbol: ins.tradingSymbol, companyName: ins.name, instrumentKey: ins.instrumentKey }));
}

function autocomplete(query, limit = 10) {
  const lower = query.toLowerCase();
  return Object.values(instrumentDataMap.getAll())
    .filter((ins) => ins.tradingSymbol && ins.tradingSymbol.toLowerCase().startsWith(lower))
    .slice(0, limit)
    .map((ins) => ins.tradingSymbol);
}

module.exports = { getCompleteSymbols, getSymbolDetails, searchSymbols, autocomplete };
