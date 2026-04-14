const axios = require('axios');
const { Op } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('../entities/Ipo');
const IpoPoint = require('../entities/IpoPoint');
const IpoFinancial = require('../entities/IpoFinancial');
const IpoObjective = require('../entities/IpoObjective');
const IpoReservation = require('../entities/IpoReservation');
const IpoLotSize = require('../entities/IpoLotSize');
const IpoValuation = require('../entities/IpoValuation');
const IpoStatusRecord = require('../entities/IpoStatusRecord');
const IpoSubscriptionDaily = require('../entities/IpoSubscriptionDaily');
const IpoGmpHistory = require('../entities/IpoGmpHistory');
const ipoCache = require('./ipoCacheService');
const logger = require('../../config/logger');

const UPSTOX_BASE = 'https://service.upstox.com';
const NIFTYTRADER_BASE = 'https://webapi.niftytrader.in';

const HTTP_TIMEOUT = 15000;
const axiosInstance = axios.create({
  timeout: HTTP_TIMEOUT,
  headers: {
    'Accept': 'application/json',
    'User-Agent': 'IpoScraper/1.0',
  },
});

/**
 * Main Scrape Cycle
 */
async function runScrape() {
  logger.info('=== IPO Scrape cycle started ===');
  const t0 = Date.now();

  try {
    // 1. Fetch active IPOs
    const activeIpos = await fetchUpstoxListByStatuses('open', 'upcoming');
    logger.info(`Active IPOs (open/upcoming): ${activeIpos.length}`);

    // 2. Fetch all for new detection
    const allIpos = await fetchUpstoxListByStatuses('open', 'upcoming', 'closed', 'listed');
    const newIpos = await filterNewIpos(allIpos);
    logger.info(`Brand-new IPOs not in DB yet: ${newIpos.length}`);

    const toProcess = new Map();
    newIpos.forEach(n => toProcess.set(n.ipoRefId, n));
    activeIpos.forEach(n => toProcess.set(n.ipoRefId, n));

    logger.info(`Total IPOs to process this cycle: ${toProcess.size}`);

    // Process IPOs
    for (const ipo of toProcess.values()) {
      try {
        await processOneIpo(ipo);
      } catch (err) {
        logger.warn(`Failed to process IPO ${ipo.ipoRefId}: ${err.message}`);
      }
    }

    // 3. GMP Pass
    await runNiftyTraderGmpPass();

    // 4. Clear cache to reflect new data
    ipoCache.clear();

  } catch (err) {
    logger.error(`Scrape cycle error: ${err.message}`);
  }

  logger.info(`=== IPO Scrape cycle done in ${Date.now() - t0}ms ===`);
}

/**
 * Reset all IPO data and start fresh sync
 */
async function resetAndResync() {
  logger.warn('!!! RESET COMPLETE IPO DATA TRIGGERED !!!');
  const t = await sequelize.transaction();
  try {
    await IpoGmpHistory.destroy({ where: {}, transaction: t });
    await IpoSubscriptionDaily.destroy({ where: {}, transaction: t });
    await IpoStatusRecord.destroy({ where: {}, transaction: t });
    await IpoValuation.destroy({ where: {}, transaction: t });
    await IpoLotSize.destroy({ where: {}, transaction: t });
    await IpoReservation.destroy({ where: {}, transaction: t });
    await IpoObjective.destroy({ where: {}, transaction: t });
    await IpoFinancial.destroy({ where: {}, transaction: t });
    await IpoPoint.destroy({ where: {}, transaction: t });
    await Ipo.destroy({ where: {}, transaction: t });

    await t.commit();
    logger.info('All IPO tables purged. Initializing fresh sync...');
    
    // Trigger fresh scrape asynchronously
    runScrape().catch(err => logger.error(`Background sync failed: ${err.message}`));
  } catch (err) {
    await t.rollback();
    logger.error(`Reset and resync failed: ${err.message}`);
    throw err;
  }
}

async function fetchUpstoxListByStatuses(...statuses) {
  const result = [];
  for (const status of statuses) {
    try {
      const url = `${UPSTOX_BASE}/nextgen-ipo/open/v1/ipos?status=${status}`;
      const response = await axiosInstance.get(url);
      const ipos = response.data?.data?.ipos;
      if (Array.isArray(ipos)) {
        result.push(...ipos);
      }
    } catch (err) {
      logger.warn(`Failed to fetch Upstox list for status ${status}: ${err.message}`);
    }
  }
  return result;
}

async function filterNewIpos(all) {
  if (all.length === 0) return [];
  const existingRefs = await Ipo.findAll({ attributes: ['ipoRefId'] });
  const knownIds = new Set(existingRefs.map(r => r.ipoRefId));
  return all.filter(n => n.ipoRefId && !knownIds.has(n.ipoRefId));
}

async function processOneIpo(listNode) {
  const { ipoRefId, slug } = listNode;
  if (!ipoRefId || !slug) return;

  await upsertIpo(listNode, slug);

  // Content Detail (Performance, Objectives, About)
  try {
    const detailUrl = `${UPSTOX_BASE}/content/open/v2/ipo/slug/${slug}`;
    const detailRes = await axiosInstance.get(detailUrl);
    const d = detailRes.data?.data;
    if (d) {
      await updateIpoContent(ipoRefId, d);
      await upsertObjectives(ipoRefId, d.objectives);
      await upsertFinancials(ipoRefId, d.performance);
    }
  } catch (err) {
    logger.warn(`Detail fetch failed for ${slug}: ${err.message}`);
  }

  // Core Detail (Registrar, Reservation, Subscription)
  try {
    const coreUrl = `${UPSTOX_BASE}/nextgen-ipo/open/v1/ipo/slug/${slug}`;
    const coreRes = await axiosInstance.get(coreUrl);
    const c = coreRes.data?.data;
    if (c) {
      await updateIpoRegistrar(ipoRefId, c.registrarInfo);
      await upsertReservation(ipoRefId, c);
      await insertSubscriptionSnapshot(ipoRefId, c);
      await updateIpoStatus(ipoRefId, c.status);
    }
  } catch (err) {
    logger.warn(`Core fetch failed for ${slug}: ${err.message}`);
  }
}

async function runNiftyTraderGmpPass() {
  try {
    const listUrl = `${NIFTYTRADER_BASE}/webapi/Ipo/gmp-list`;
    const response = await axiosInstance.get(listUrl);
    const items = response.data?.resultData;
    if (!Array.isArray(items)) return;

    for (const item of items) {
      let ntSlug = item.slug_url || item.id;
      if (!ntSlug) continue;
      try {
        await fetchAndInsertNiftyTraderDetail(ntSlug);
      } catch (err) {
        logger.warn(`NiftyTrader failed for ${ntSlug}: ${err.message}`);
      }
    }
  } catch (err) {
    logger.warn(`GMP pass failed: ${err.message}`);
  }
}

async function fetchAndInsertNiftyTraderDetail(ntSlug) {
  const url = `${NIFTYTRADER_BASE}/webapi/Ipo/ipo-company-detail?id=${ntSlug}`;
  const response = await axiosInstance.get(url);
  const det = response.data?.resultData?.ipo_detail;
  if (!det) return;

  const refId = await resolveRefIdByNtSlug(ntSlug, det.ipo_name);
  if (!refId) return;

  await Ipo.update({ niftytraderSlug: ntSlug }, { where: { ipoRefId: refId, niftytraderSlug: null } });

  const resultData = response.data.resultData;
  if (Array.isArray(resultData.gmp)) {
    await insertGmpHistory(refId, resultData.gmp, det.maximum_price);
  }
  if (Array.isArray(resultData.valuations)) {
    await upsertValuations(refId, resultData.valuations);
  }
  if (Array.isArray(resultData.lot_sizes)) {
    await upsertLotSizes(refId, resultData.lot_sizes);
  }
  await upsertPoints(refId, 'strength', det.strength || '');
  await upsertPoints(refId, 'risk', det.risk || '');
}

async function upsertIpo(n, slug) {
  const timeline = n.timeline || {};
  const data = {
    ipoRefId: n.ipoRefId,
    slug: slug,
    symbol: n.symbol,
    isin: n.isin,
    name: n.name,
    issueType: n.issueType,
    industry: n.industry,
    listingExchange: n.listingExchange,
    nseEnabled: !!n.nseEnabled,
    bseEnabled: !!n.bseEnabled,
    faceValue: n.faceValue,
    issueSizeCr: n.issueSize,
    lotSize: n.lotSize,
    minimumQuantity: n.minimumQuantity,
    minPrice: n.minimumPrice,
    maxPrice: n.maximumPrice,
    cutOffPrice: n.cutOffPrice,
    biddingStartDate: parseDate(timeline.applicationStartDate),
    biddingEndDate: parseDate(timeline.applicationEndDate),
    allotmentDate: parseDate(timeline.allotmentDate),
    listingDate: parseDate(timeline.listingDate),
    logoUrl: n.logoUrl,
  };

  await Ipo.upsert(data);
}

async function updateIpoContent(refId, d) {
  const data = {};
  if (d.brandName) data.brandName = d.brandName;
  if (d.shortName) data.shortName = d.shortName;
  if (d.about) data.about = stripHtml(d.about);
  if (d.logoUrl) data.logoUrl = d.logoUrl;

  if (Object.keys(data).length > 0) {
    await Ipo.update(data, { where: { ipoRefId: refId } });
  }
}

async function updateIpoRegistrar(refId, r) {
  if (!r) return;
  const data = {};
  if (r.name) data.registrarName = r.name;
  if (r.website) data.registrarWebsite = r.website;

  if (Object.keys(data).length > 0) {
    await Ipo.update(data, { where: { ipoRefId: refId } });
  }
}

async function updateIpoStatus(refId, status) {
  if (!status) return;
  await IpoStatusRecord.create({
    ipoRefId: refId,
    status: status,
    recordedAt: new Date(),
  });
}

async function upsertObjectives(refId, arr) {
  if (!Array.isArray(arr) || arr.length === 0) return;
  await IpoObjective.destroy({ where: { ipoRefId: refId } });
  let seq = 1;
  const objs = arr.map(obj => ({
    ipoRefId: refId,
    title: obj.title,
    description: obj.description,
    ratioPct: obj.ratio,
    seq: seq++,
  }));
  await IpoObjective.bulkCreate(objs);
}

async function upsertFinancials(refId, perf) {
  if (!perf) return;
  const periods = new Map();
  const merge = (metricArr, key) => {
    if (!Array.isArray(metricArr)) return;
    metricArr.forEach(r => {
      const y = r.year?.trim();
      if (!y) return;
      if (!periods.has(y)) periods.set(y, {});
      periods.get(y)[key] = r.value;
    });
  };
  merge(perf.revenue, 'revenue');
  merge(perf.assets, 'assets');
  merge(perf.pat, 'pat');
  merge(perf.ebitda, 'ebitda');

  for (const [label, values] of periods.entries()) {
    await IpoFinancial.upsert({
      ipoRefId: refId,
      periodLabel: label,
      ...values,
    });
  }
}

async function upsertReservation(refId, c) {
  const categories = [
    { name: 'Retail', value: c.retail },
    { name: 'NII', value: c.nii },
    { name: 'QIB', value: c.qib },
  ];
  let seq = 1;
  for (const cat of categories) {
    if (cat.value > 0) {
      await IpoReservation.upsert({
        ipoRefId: refId,
        categoryName: cat.name,
        sharesOffered: cat.value,
        seq: seq++,
      });
    }
  }
}

async function insertSubscriptionSnapshot(refId, c) {
  const dailyArr = c.dailySubscriptionInfos;
  if (!Array.isArray(dailyArr)) return;

  for (const day of dailyArr) {
    const date = parseDate(day.date);
    if (!date) continue;
    
    const subs = day.subscription;
    if (!Array.isArray(subs)) continue;
    for (const s of subs) {
      await IpoSubscriptionDaily.upsert({
        ipoRefId: refId,
        subscriptionDate: date,
        category: s.subscriptionType,
        qtyApplied: s.qtyApplied,
        qtyReserved: s.qtyReserved,
        subscriptionValue: s.subscriptionValue,
      });
    }
  }
}

async function insertGmpHistory(refId, gmpArr, ipoPrice) {
  for (const g of gmpArr) {
    const gmpDate = parseDate(g.gmp_date);
    if (!gmpDate) continue;

    let estPct = g.estimated_listing_percentage;
    if (typeof estPct === 'string') estPct = estPct.replace('%', '').trim();

    await IpoGmpHistory.upsert({
      ipoRefId: refId,
      gmpDate: gmpDate,
      ipoPrice: ipoPrice,
      gmpPrice: g.gmp_price,
      estimatedListingPrice: g.estimated_listing_price?.toString().replace(/[^0-9.]/g, ''),
      estimatedListingPct: estPct,
      source: 'niftytrader',
    });
  }
}

async function upsertValuations(refId, arr) {
  for (const v of arr) {
    await IpoValuation.upsert({
      ipoRefId: refId,
      metricName: v.name,
      value: v.value,
      seq: v.seq,
    });
  }
}

async function upsertLotSizes(refId, arr) {
  for (const l of arr) {
    const raw = l.name || '';
    const parts = raw.match(/([^(]+)(?:\(([^)]+)\))?/);
    const type = parts ? parts[1].trim() : raw;
    const label = parts && parts[2] ? parts[2].trim() : null;

    await IpoLotSize.upsert({
      ipoRefId: refId,
      investorType: type,
      label: label,
      lots: l.lot,
      shares: l.shares,
      price: l.price,
    });
  }
}

async function upsertPoints(refId, type, html) {
  if (!html) return;
  const items = extractListItems(html);
  if (items.length === 0) return;

  await IpoPoint.destroy({ where: { ipoRefId: refId, pointType: type } });
  let seq = 1;
  await IpoPoint.bulkCreate(items.map(text => ({
    ipoRefId: refId,
    pointType: type,
    pointText: text,
    seq: seq++,
  })));
}

function stripHtml(h) {
  if (!h) return '';
  return h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

function extractListItems(h) {
  const items = [];
  const regex = /<li[^>]*>(.*?)<\/li>/gi;
  let match;
  while ((match = regex.exec(h)) !== null) {
    const t = stripHtml(match[1]);
    if (t) items.push(t);
  }
  return items;
}

function parseDate(s) {
  if (!s) return null;
  // If already in YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  // If DD-MM-YYYY
  const dm = s.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (dm) return `${dm[3]}-${dm[2]}-${dm[1]}`;
  
  // Try JS date
  try {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
  } catch (e) {}
  return null;
}

async function resolveRefIdByNtSlug(slug, name) {
  const ipo = await Ipo.findOne({
    where: { [Op.or]: [{ niftytraderSlug: slug }, { name: { [Op.like]: `%${name?.replace(' IPO', '').trim()}%` } }] },
  });
  return ipo?.ipoRefId;
}

module.exports = {
  runScrape,
  resetAndResync,
  runNiftyTraderGmpPass,
};
