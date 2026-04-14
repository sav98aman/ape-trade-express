const { Op } = require('sequelize');
const sequelize = require('../config/database');
const SubscriptionPlan = require('./SubscriptionPlan');
const PlanFeature = require('./PlanFeature');
const UserSubscription = require('./UserSubscription');
const Razorpay = require('razorpay');
const crypto = require('crypto');

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

async function getAllActivePlans() {
  return SubscriptionPlan.findAll({
    where: { isActive: true },
    include: [{ model: PlanFeature, as: 'featureList' }],
  });
}

async function submitPayment(user, planId, utrNumber) {
  const existing = await UserSubscription.findOne({ where: { paymentReference: utrNumber } });
  if (existing) throw new Error('Payment reference already exists');

  const plan = await SubscriptionPlan.findByPk(planId);
  if (!plan) throw new Error('Plan not found');

  return UserSubscription.create({
    userId: user.id,
    planId,
    paymentReference: utrNumber,
    status: 'PENDING',
    createdAt: new Date(),
  });
}

async function createRazorpayOrder(user, planId) {
  const plan = await SubscriptionPlan.findByPk(planId);
  if (!plan) throw new Error('Plan not found or inactive');

  const options = {
    amount: Math.round(parseFloat(plan.price) * 100), // Razorpay expects amount in paise
    currency: 'INR',
    receipt: `subs_${user.id}_${Date.now()}`,
  };

  const order = await razorpay.orders.create(options);

  // Create pending subscription record
  await UserSubscription.create({
    userId: user.id,
    planId,
    razorpayOrderId: order.id,
    paymentReference: order.id, // Use order ID as initial ref
    status: 'PENDING',
    createdAt: new Date(),
  });

  return {
    orderId: order.id,
    amount: options.amount,
    currency: options.currency,
    key: process.env.RAZORPAY_KEY_ID,
    name: 'Paper Trade Pro',
    description: `Subscription: ${plan.name}`,
  };
}

async function verifyRazorpayPayment(user, payload) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = payload;

  const body = razorpay_order_id + '|' + razorpay_payment_id;
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(body.toString())
    .digest('hex');

  const isAuthentic = expectedSignature === razorpay_signature;

  if (isAuthentic) {
    const sub = await UserSubscription.findOne({
      where: { razorpayOrderId: razorpay_order_id, userId: user.id },
      include: [{ model: SubscriptionPlan, as: 'plan' }],
    });

    if (!sub) throw new Error('Subscription order not found');
    if (sub.status === 'ACTIVE') return sub; // Already processed

    const now = new Date();
    sub.status = 'ACTIVE';
    sub.startDate = now;
    sub.endDate = new Date(now.getTime() + sub.plan.durationDays * 24 * 60 * 60 * 1000);
    sub.razorpayPaymentId = razorpay_payment_id;
    sub.razorpaySignature = razorpay_signature;
    sub.updatedAt = now;
    await sub.save();
    return sub;
  } else {
    throw new Error('Invalid payment signature');
  }
}
async function getUserSubscriptions(userId) {
  return UserSubscription.findAll({
    where: { userId },
    include: [{ model: SubscriptionPlan, as: 'plan', include: [{ model: PlanFeature, as: 'featureList' }] }],
  });
}

async function hasAccess(userId, requiredFeature) {
  const activeSubs = await UserSubscription.findAll({
    where: { userId, status: 'ACTIVE', endDate: { [Op.gt]: new Date() } },
    include: [{ model: SubscriptionPlan, as: 'plan', include: [{ model: PlanFeature, as: 'featureList' }] }],
  });
  for (const sub of activeSubs) {
    const features = (sub.plan.featureList || []).map((f) => f.featureKey);
    if (features.includes(requiredFeature)) return true;
  }
  return false;
}

async function getPendingSubscriptions() {
  return UserSubscription.findAll({
    where: { status: 'PENDING' },
    include: [{ model: SubscriptionPlan, as: 'plan' }],
  });
}

async function approveSubscription(subId) {
  const sub = await UserSubscription.findByPk(subId, {
    include: [{ model: SubscriptionPlan, as: 'plan' }],
  });
  if (!sub) throw new Error('Subscription not found');
  if (sub.status !== 'PENDING') throw new Error('Subscription is not in PENDING state');

  const now = new Date();
  sub.status = 'ACTIVE';
  sub.startDate = now;
  sub.endDate = new Date(now.getTime() + sub.plan.durationDays * 24 * 60 * 60 * 1000);
  sub.updatedAt = now;
  await sub.save();
  return sub;
}

async function rejectSubscription(subId) {
  const sub = await UserSubscription.findByPk(subId);
  if (!sub) throw new Error('Subscription not found');
  if (sub.status !== 'PENDING') throw new Error('Subscription is not in PENDING state');

  sub.status = 'CANCELLED';
  sub.updatedAt = new Date();
  await sub.save();
  return sub;
}

async function getTotalRevenue() {
  const result = await sequelize.query(
    `SELECT COALESCE(SUM(sp.price), 0) as total
     FROM user_subscriptions us
     JOIN subscription_plans sp ON us.plan_id = sp.id
     WHERE us.status = 'ACTIVE'`,
    { type: sequelize.QueryTypes.SELECT }
  );
  return parseFloat(result[0].total);
}

module.exports = {
  getAllActivePlans,
  submitPayment,
  createRazorpayOrder,
  verifyRazorpayPayment,
  getUserSubscriptions,
  hasAccess,
  getPendingSubscriptions,
  approveSubscription,
  rejectSubscription,
  getTotalRevenue,
};
