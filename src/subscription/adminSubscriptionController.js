const express = require('express');
const router = express.Router();
const subscriptionService = require('./subscriptionService');
const { requireAdmin } = require('../security/jwtMiddleware');

function formatSub(sub) {
  return {
    id: sub.id,
    userId: sub.userId,
    planId: sub.planId,
    plan: sub.plan ? { id: sub.plan.id, name: sub.plan.name, price: sub.plan.price } : null,
    paymentReference: sub.paymentReference,
    status: sub.status,
    startDate: sub.startDate,
    endDate: sub.endDate,
    createdAt: sub.createdAt,
  };
}

// GET /admin/subscriptions/pending
router.get('/pending', requireAdmin, async (req, res) => {
  const subs = await subscriptionService.getPendingSubscriptions();
  res.json(subs.map(formatSub));
});

// POST /admin/subscriptions/:subId/approve
router.post('/:subId/approve', requireAdmin, async (req, res) => {
  try {
    const sub = await subscriptionService.approveSubscription(req.params.subId);
    res.json(formatSub(sub));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// POST /admin/subscriptions/:subId/reject
router.post('/:subId/reject', requireAdmin, async (req, res) => {
  try {
    const sub = await subscriptionService.rejectSubscription(req.params.subId);
    res.json(formatSub(sub));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
