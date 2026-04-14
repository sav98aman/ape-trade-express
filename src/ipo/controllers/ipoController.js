const express = require('express');
const router = express.Router();
const ipoService = require('../services/ipoService');

// GET /ipos?page=0&size=10&sort=openDate,desc&status=Current&type=MAINBOARD&search=
router.get('/', async (req, res) => {
  const { page = 0, size = 10, sortBy = 'listingDate', direction = 'desc', sort, status, type, search } = req.query;
  const result = await ipoService.getAllIpos({
    page: parseInt(page), size: parseInt(size), sortBy, direction, sort, status, type, search,
  });
  res.json(result);
});

// GET /ipos/slug/:slug
router.get('/slug/:slug', async (req, res) => {
  const ipo = await ipoService.getIpoBySlug(req.params.slug);
  if (!ipo) return res.status(404).json({ error: 'IPO not found' });
  res.json(ipoService.convertToDTO(ipo));
});

// GET /ipos/:refId
router.get('/:refId', async (req, res) => {
  const dto = await ipoService.getIpoDetail(req.params.refId);
  if (!dto) return res.status(404).json({ error: 'IPO not found' });
  res.json(dto);
});

module.exports = router;
