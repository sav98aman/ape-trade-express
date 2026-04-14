const { Op } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('../entities/Ipo');
const IpoGmpHistory = require('../entities/IpoGmpHistory');
const IpoFinancial = require('../entities/IpoFinancial');
const IpoSubscriptionDaily = require('../entities/IpoSubscriptionDaily');
const IpoObjective = require('../entities/IpoObjective');
const IpoPoint = require('../entities/IpoPoint');
const ipoCache = require('./ipoCacheService');
const logger = require('../../config/logger');

async function getAllIpos({ page = 0, size = 10, sortBy = 'listingDate', direction = 'desc', status, type, search, sort }) {
  // Parse combined sort param like "openDate,desc"
  if (sort) {
    const parts = sort.split(',');
    sortBy = parts[0] || sortBy;
    direction = parts[1] || direction;
  }

  const today = todayIST();
  const conditions = [];

  // Status filter — computed from dates
  if (status) {
    switch (status) {
      case 'Current':
        conditions.push({ biddingStartDate: { [Op.lte]: today } });
        conditions.push({ biddingEndDate: { [Op.gte]: today } });
        break;
      case 'Upcoming':
        conditions.push({
          [Op.or]: [
            { biddingStartDate: { [Op.gt]: today } },
            { biddingStartDate: null },
          ],
        });
        conditions.push({ listingDate: null });
        break;
      case 'Closed':
        conditions.push({ biddingEndDate: { [Op.lt]: today, [Op.ne]: null } });
        conditions.push({
          [Op.or]: [
            { listingDate: { [Op.gt]: today } },
            { listingDate: null },
          ],
        });
        break;
      case 'Listed':
        conditions.push({ listingDate: { [Op.lte]: today, [Op.ne]: null } });
        break;
    }
  }

  // Search filter
  if (search) {
    conditions.push({ name: { [Op.like]: `%${search}%` } });
  }

  // Type filter
  if (type && type !== 'ALL') {
    if (type === 'SME') {
      conditions.push({
        [Op.or]: [
          { lotSize: { [Op.gte]: 150 } },
          { name: { [Op.like]: '%SME%' } },
        ],
      });
    } else if (type === 'MAINBOARD') {
      // Include IPOs with lotSize < 150 OR null lotSize (not explicitly SME)
      conditions.push({
        [Op.or]: [
          { lotSize: { [Op.lt]: 150 } },
          { lotSize: null },
        ],
      });
      conditions.push({ name: { [Op.notLike]: '%SME%' } });
    }
  }

  const where = conditions.length > 0 ? { [Op.and]: conditions } : {};

  // --- START CACHING LOGIC ---
  // Only cache if there's no search string and we are on the first pages
  const isCacheable = !search;
  if (isCacheable) {
    const cachedData = ipoCache.get(status, type);
    if (cachedData) {
      // Handle sorting and pagination on cached data
      // For now, we assume sorting is consistent in dashboard
      const totalElements = cachedData.length;
      const totalPages = Math.ceil(totalElements / size);
      const start = page * size;
      const sliced = cachedData.slice(start, start + size);
      return { content: sliced, totalElements, totalPages, page, size, fromCache: true };
    }
  }
  // --- END CACHING LOGIC ---

  // Sort column mapping
  const sortColMap = {
    listingDate: 'listing_date',
    openDate: 'bidding_start_date',
    closeDate: 'bidding_end_date',
    companyName: 'name',
    lotSize: 'lot_size',
  };
  const sortCol = sortColMap[sortBy] || 'listing_date';
  const order = [[sortCol, direction.toUpperCase()]];

  const { count, rows } = await Ipo.findAndCountAll({
    where,
    order,
    limit: size,
    offset: page * size,
  });

  if (rows.length === 0) return { content: [], totalElements: 0, totalPages: 0, page, size, message: 'No IPOs found for the selected filters.' };

  const ids = rows.map((r) => r.ipoRefId);

  // Batch fetch GMP histories and objectives — mirrors Spring's optimized queries
  const latestGmps = await IpoGmpHistory.findAll({
    where: { ipoRefId: { [Op.in]: ids } },
    order: [['gmp_date', 'DESC']],
  });
  const gmpByIpo = {};
  for (const g of latestGmps) {
    if (!gmpByIpo[g.ipoRefId]) gmpByIpo[g.ipoRefId] = g;
  }

  const objectives = await IpoObjective.findAll({ where: { ipoRefId: { [Op.in]: ids } } });
  const objectivesByIpo = {};
  for (const o of objectives) {
    if (!objectivesByIpo[o.ipoRefId]) objectivesByIpo[o.ipoRefId] = [];
    objectivesByIpo[o.ipoRefId].push(o.description);
  }

  const content = rows.map((ipo) =>
    convertToDTO(ipo, gmpByIpo[ipo.ipoRefId] || null, objectivesByIpo[ipo.ipoRefId] || [], false)
  );

  // Cache the full result set (unpaginated) if it's a first page hit for a cacheable query
  if (isCacheable && page === 0) {
    // To properly cache the "full" list, we'd need to fetch without limit, 
    // but for now, we cache what we found. If the dashboard often asks for all, 
    // maybe we should fetch the whole list for the status. 
    // Recommendation: Fetch full list if cacheable to avoid incomplete cache.
    (async () => {
      const allRows = await Ipo.findAll({ where, order });
      const allIds = allRows.map(r => r.ipoRefId);
      const [allGmps, allObjs] = await Promise.all([
        IpoGmpHistory.findAll({ where: { ipoRefId: { [Op.in]: allIds } }, order: [['gmp_date', 'DESC']] }),
        IpoObjective.findAll({ where: { ipoRefId: { [Op.in]: allIds } } })
      ]);
      const gMap = {}; allGmps.forEach(g => { if(!gMap[g.ipoRefId]) gMap[g.ipoRefId] = g; });
      const oMap = {}; allObjs.forEach(o => { if(!oMap[o.ipoRefId]) oMap[o.ipoRefId] = []; oMap[o.ipoRefId].push(o.description); });
      
      const fullContent = allRows.map(i => convertToDTO(i, gMap[i.ipoRefId], oMap[i.ipoRefId], false));
      ipoCache.set(status, type, fullContent);
    })().catch(err => logger.error(`Background caching failed: ${err.message}`));
  }

  return { content, totalElements: count, totalPages: Math.ceil(count / size), page, size };
}

async function getIpoDetail(ipoRefId) {
  const ipo = await Ipo.findByPk(ipoRefId, {
    include: [{ model: IpoPoint, as: 'points' }],
  });
  if (!ipo) return null;

  const dto = convertToDTO(ipo);

  dto.gmpHistory = (await IpoGmpHistory.findAll({
    where: { ipoRefId },
    order: [['gmp_date', 'ASC']],
  })).map((h) => ({ date: h.gmpDate, gmp: parseFloat(h.gmpPrice), gmpPercent: parseFloat(h.estimatedListingPct) }));

  dto.subscriptionHistory = (await IpoSubscriptionDaily.findAll({
    where: { ipoRefId },
    order: [['recorded_at', 'ASC']],
  })).map((s) => ({ date: s.subscriptionDate, category: s.category, value: s.subscriptionValue != null ? parseFloat(s.subscriptionValue) : null }));

  dto.financialHistory = (await IpoFinancial.findAll({
    where: { ipoRefId },
    order: [['period_end_date', 'ASC']],
  })).map((f) => ({
    label: f.periodLabel,
    revenue: f.revenue != null ? parseFloat(f.revenue) : null,
    pat: f.pat != null ? parseFloat(f.pat) : null,
    assets: f.assets != null ? parseFloat(f.assets) : null,
    netWorth: f.netWorth != null ? parseFloat(f.netWorth) : null,
    borrowings: f.borrowings != null ? parseFloat(f.borrowings) : null,
  }));

  return dto;
}

async function getIpoBySlug(slug) {
  return Ipo.findOne({ where: { slug }, include: [{ model: IpoPoint, as: 'points' }] });
}

async function getAllRegistrars({ page = 0, size = 10, search }) {
  const where = search ? { registrarName: { [Op.like]: `%${search}%` } } : {};

  const rows = await Ipo.findAll({
    attributes: [
      'registrarName',
      'registrarWebsite',
      [sequelize.fn('COUNT', sequelize.col('ipo_ref_id')), 'ipoCount'],
    ],
    where: { registrarName: { [Op.not]: null }, ...where },
    group: ['registrarName', 'registrarWebsite'],
    order: [[sequelize.fn('COUNT', sequelize.col('ipo_ref_id')), 'DESC']],
  });

  const total = rows.length;
  const sliced = rows.slice(page * size, page * size + size);

  const content = await Promise.all(
    sliced.map(async (row) => {
      const recent = await Ipo.findAll({
        where: { registrarName: row.registrarName },
        order: [['listing_date', 'DESC']],
        limit: 5,
        attributes: ['name'],
      });
      return {
        id: row.registrarName,
        name: row.registrarName,
        ipoCount: parseInt(row.dataValues.ipoCount),
        websiteLink: row.registrarWebsite,
        checkStatusLink: row.registrarWebsite,
        recentIpos: recent.map((i) => i.name),
      };
    })
  );

  return { content, totalElements: total, totalPages: Math.ceil(total / size), number: page, page, size };
}

function computeStatus(ipo) {
  const today = todayIST();
  const open = ipo.biddingStartDate;
  const close = ipo.biddingEndDate;
  const listing = ipo.listingDate;
  if (listing && listing <= today) return 'Listed';
  if (open && close && open <= today && close >= today) return 'Current';
  if (close && close < today) return 'Closed';
  if (open && open > today) return 'Upcoming';
  return 'Upcoming'; // null dates = upcoming (not announced yet)
}

function convertToDTO(ipo, gmpHistory = null, objectives = [], fetchIfMissing = true) {
  const points = ipo.points || [];
  const toNum = (v) => (v != null ? parseFloat(v) : null);
  return {
    id: ipo.ipoRefId,
    companyName: ipo.name,
    logo: ipo.logoUrl,
    priceLower: toNum(ipo.minPrice),
    priceUpper: toNum(ipo.maxPrice),
    issueSize: ipo.issueSizeCr ? `${ipo.issueSizeCr} Cr` : null,
    lotSize: ipo.lotSize,
    openDate: ipo.biddingStartDate,
    closeDate: ipo.biddingEndDate,
    listingDate: ipo.listingDate,
    allotmentDate: ipo.allotmentDate,
    status: computeStatus(ipo),
    category: determineCategory(ipo),
    gmp: gmpHistory ? toNum(gmpHistory.gmpPrice) : null,
    gmpPercent: gmpHistory ? toNum(gmpHistory.estimatedListingPct) : null,
    registrar: ipo.registrarName
      ? { name: ipo.registrarName, websiteLink: ipo.registrarWebsite }
      : null,
    about: ipo.about,
    industry: ipo.industry,
    faceValue: ipo.faceValue != null ? String(ipo.faceValue) : null,
    isin: ipo.isin,
    freshIssue: ipo.freshIssueCr ? `${ipo.freshIssueCr} Cr` : null,
    ofsIssue: ipo.ofsIssueCr ? `${ipo.ofsIssueCr} Cr` : null,
    leadManager: ipo.leadManagerName,
    listingExchange: ipo.listingExchange,
    objectives: objectives || [],
    highlights: points.map((p) => ({ type: p.pointType, text: p.pointText })),
  };
}

function determineCategory(ipo) {
  if (ipo.name && ipo.name.toUpperCase().includes('SME')) return 'SME';
  if (ipo.lotSize && ipo.lotSize >= 150) return 'SME';
  return 'MAINBOARD';
}

function todayIST() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().split('T')[0];
}

module.exports = { getAllIpos, getIpoDetail, getIpoBySlug, getAllRegistrars, convertToDTO };
