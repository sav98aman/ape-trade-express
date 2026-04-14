const express = require('express');
const router = express.Router();
const orderService = require('../services/orderService');
const Order = require('../models/Order');
const { requireAuth } = require('../../security/jwtMiddleware');

// POST /paper/orders
router.post('/', requireAuth, async (req, res) => {
  try {
    const result = await orderService.placeOrder(req.user.id, req.body);
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// DELETE /paper/orders/:orderId
router.delete('/:orderId', requireAuth, async (req, res) => {
  try {
    const result = await orderService.cancelOrder(req.user.id, req.params.orderId);
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// GET /paper/orders
router.get('/', requireAuth, async (req, res) => {
  const orders = await Order.findAll({
    where: { userId: req.user.id },
    order: [['placed_at', 'DESC']],
  });
  res.json(orders);
});

// GET /paper/orders/:orderId
router.get('/:orderId', requireAuth, async (req, res) => {
  const order = await Order.findByPk(req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (String(order.userId) !== String(req.user.id)) {
    return res.status(403).json({ error: 'Unauthorized' });
  }
  res.json(order);
});

module.exports = router;
