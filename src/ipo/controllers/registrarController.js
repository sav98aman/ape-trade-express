const express = require('express');
const router = express.Router();
const ipoService = require('../services/ipoService');

// GET /registrars?page=0&size=10&search=
router.get('/', async (req, res) => {
  const { page = 0, size = 10, search } = req.query;
  const result = await ipoService.getAllRegistrars({ page: parseInt(page), size: parseInt(size), search });
  res.json(result);
});

module.exports = router;
