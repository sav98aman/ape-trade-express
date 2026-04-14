const express = require('express');
const router = express.Router();
const ipoService = require('../services/ipoService');
const scraperService = require('../services/ipoScraperService');
const Ipo = require('../entities/Ipo');
const IpoGmpHistory = require('../entities/IpoGmpHistory');
const { requireAdmin } = require('../../security/jwtMiddleware');
const logger = require('../../config/logger');

// GET /admin/ipos?size=1000&sort=openDate,desc
router.get('/', requireAdmin, async (req, res) => {
  const { page = 0, size = 50, sort } = req.query;
  let sortBy = 'listingDate', direction = 'desc';
  if (sort) {
    const parts = sort.split(',');
    sortBy = parts[0] === 'openDate' ? 'biddingStartDate' : parts[0];
    direction = parts[1] || 'desc';
  }
  const result = await ipoService.getAllIpos({ page: parseInt(page), size: parseInt(size), sortBy, direction });
  res.json(result);
});

// GET /admin/ipos/registrars
router.get('/registrars', requireAdmin, async (req, res) => {
  const { page = 0, size = 50 } = req.query;
  const result = await ipoService.getAllRegistrars({ page: parseInt(page), size: parseInt(size) });
  res.json(result.content);
});

// POST /admin/ipos/reset
router.post('/reset', requireAdmin, async (req, res) => {
  try {
    await scraperService.resetAndResync();
    res.json({ message: 'IPO reset and synchronization process started.' });
  } catch (e) {
    logger.error(`IPO reset failed: ${e.message}`);
    res.status(500).json({ error: e.message });
  }
});

// POST /admin/ipos/sync
router.post('/sync', requireAdmin, async (req, res) => {
  // Start async sync like in the Java backend
  scraperService.runScrape().catch(e => logger.error(`Background sync failed: ${e.message}`));
  res.json({ message: 'IPO synchronization process started.' });
});

// POST /admin/ipos/sync-gmp
router.post('/sync-gmp', requireAdmin, async (req, res) => {
  // Start async GMP sync
  scraperService.runNiftyTraderGmpPass().catch(e => logger.error(`Background GMP sync failed: ${e.message}`));
  res.json({ message: 'GMP history synchronization process started.' });
});

// GET /admin/ipos/:id
router.get('/:id', requireAdmin, async (req, res) => {
  const ipo = await ipoService.getIpoDetail(req.params.id);
  if (!ipo) return res.status(404).json({ error: 'IPO not found' });
  res.json(ipo);
});

// PUT /admin/ipos/:id
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const ipo = await Ipo.findByPk(req.params.id);
    if (!ipo) return res.status(404).json({ error: 'IPO not found' });

    const {
      companyName, status, openDate, closeDate, listingDate, allotmentDate,
      priceRange, priceLower, priceUpper, lotSize, issueSize, gmp, gmpPercent,
      logo, prospectusUrl, nseUrl, bseUrl,
    } = req.body;

    if (companyName) ipo.name = companyName;
    if (openDate) ipo.biddingStartDate = openDate;
    if (closeDate) ipo.biddingEndDate = closeDate;
    if (listingDate) ipo.listingDate = listingDate;
    if (allotmentDate) ipo.allotmentDate = allotmentDate;
    if (priceLower != null) ipo.minPrice = priceLower;
    if (priceUpper != null) ipo.maxPrice = priceUpper;
    if (lotSize != null) ipo.lotSize = lotSize;
    if (logo) ipo.logoUrl = logo;

    await ipo.save();

    if (gmp != null || gmpPercent != null) {
      await IpoGmpHistory.create({
        ipoRefId: ipo.ipoRefId,
        gmpDate: new Date().toISOString().split('T')[0],
        gmpPrice: gmp || 0,
        estimatedListingPct: gmpPercent || 0,
      });
    }

    const detail = await ipoService.getIpoDetail(ipo.ipoRefId);
    res.json(detail);
  } catch (e) {
    logger.error(`IPO update failed: ${e.message}`);
    res.status(500).json({ error: e.message });
  }
});

// POST /admin/ipos/:id/gmp-history
router.post('/:id/gmp-history', requireAdmin, async (req, res) => {
  try {
    const { gmp, gmpPercent } = req.body;
    const entry = await IpoGmpHistory.create({
      ipoRefId: req.params.id,
      gmpDate: new Date().toISOString().split('T')[0],
      gmpPrice: gmp || 0,
      estimatedListingPct: gmpPercent || 0,
    });
    res.json(entry);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
