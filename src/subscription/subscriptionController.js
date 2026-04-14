const express = require('express');
const router = express.Router();
const subscriptionService = require('./subscriptionService');
const activityTrackingService = require('../analytics/activityTrackingService');
const { requireAuth, requireAdmin } = require('../security/jwtMiddleware');
const logger = require('../config/logger');

// GET /subscriptions/plans  — public
router.get('/plans', async (req, res) => {
  const plans = await subscriptionService.getAllActivePlans();
  res.json(
    plans.map((p) => ({
      id: p.id,
      planCode: p.planCode,
      name: p.name,
      price: p.price,
      durationDays: p.durationDays,
      features: (p.featureList || []).map((f) => f.featureKey),
    }))
  );
});

// POST /subscription/create-order
router.post('/create-order', requireAuth, async (req, res) => {
  const { planId } = req.body;
  if (!planId) return res.status(400).json({ error: 'planId is required' });
  try {
    const order = await subscriptionService.createRazorpayOrder(req.user, planId);
    res.json(order);
  } catch (e) {
    logger.error(`Error creating Razorpay order: ${e.message}`);
    res.status(500).json({ error: e.message });
  }
});

// POST /subscription/verify-payment
router.post('/verify-payment', requireAuth, async (req, res) => {
  try {
    const sub = await subscriptionService.verifyRazorpayPayment(req.user, req.body);
    activityTrackingService.track(req.user, 'SUBSCRIPTION_ACTIVATED', `subId:${sub.id}`).catch(() => {});
    res.json(formatSub(sub));
  } catch (e) {
    logger.error(`Error verifying payment: ${e.message}`);
    res.status(400).json({ error: e.message });
  }
});

// POST /subscriptions/submit-payment
router.post('/submit-payment', requireAuth, async (req, res) => {
  const { planId, utrNumber } = req.body;
  if (!planId || !utrNumber) {
    return res.status(400).json({ error: 'planId and utrNumber are required' });
  }
  try {
    const sub = await subscriptionService.submitPayment(req.user, planId, utrNumber);
    activityTrackingService.track(req.user, 'SUBSCRIPTION_SUBMITTED', `planId:${planId}`).catch(() => {});
    res.json(formatSub(sub));
  } catch (e) {
    logger.error(`Error submitting payment: ${e.message}`);
    res.status(400).json({ error: e.message });
  }
});

// GET /subscriptions/me
router.get('/me', requireAuth, async (req, res) => {
  const subs = await subscriptionService.getUserSubscriptions(req.user.id);
  res.json(subs.map(formatSub));
});

// Admin routes
// GET /subscriptions/admin/pending
router.get('/admin/pending', requireAdmin, async (req, res) => {
  const subs = await subscriptionService.getPendingSubscriptions();
  res.json(subs.map(formatSub));
});

// POST /subscriptions/admin/:subId/approve
router.post('/admin/:subId/approve', requireAdmin, async (req, res) => {
  try {
    const sub = await subscriptionService.approveSubscription(req.params.subId);
    res.json(formatSub(sub));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// POST /subscriptions/admin/:subId/reject
router.post('/admin/:subId/reject', requireAdmin, async (req, res) => {
  try {
    const sub = await subscriptionService.rejectSubscription(req.params.subId);
    res.json(formatSub(sub));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

function formatSub(sub) {
  return {
    id: sub.id,
    userId: sub.userId,
    planId: sub.planId,
    plan: sub.plan ? { id: sub.plan.id, name: sub.plan.name, price: sub.plan.price } : null,
    planName: sub.plan ? sub.plan.name : 'Unknown Plan',
    paymentReference: sub.paymentReference,
    status: sub.status,
    startDate: sub.startDate,
    endDate: sub.endDate,
    createdAt: sub.createdAt,
  };
}

module.exports = router;
