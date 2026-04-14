const Order = require('../models/Order');
const walletService = require('./virtualWalletService');
const marginService = require('./marginService');
const instrumentDataMap = require('../../upstox/upstoxInstrumentDataMap');

async function placeOrder(userId, req) {
  // 1. Fetch instrument details
  const allInstruments = instrumentDataMap.getAll();
  const instrument = Object.values(allInstruments).find(
    (i) => i.instrumentKey === req.instrumentKey
  );
  if (!instrument) throw new Error(`Instrument not found: ${req.instrumentKey}`);

  const lotSize = instrument.lotSize || 1;

  // 2. Validate lot size for F&O
  if (req.quantity % lotSize !== 0) {
    throw new Error(`Quantity must be a multiple of lot size: ${lotSize}`);
  }

  // 3. Calculate margin required
  const marginRequired = await marginService.calculateMargin(
    req.instrumentKey,
    req.productType,
    req.orderType,
    req.quantity,
    req.price,
    lotSize
  );

  // 4. Block margin
  const success = await walletService.blockMargin(userId, marginRequired);
  if (!success) throw new Error('Insufficient virtual margin available');

  // 5. Save order
  const order = await Order.create({
    userId,
    instrumentKey: req.instrumentKey,
    tradingSymbol: instrument.tradingSymbol,
    transactionType: req.transactionType,
    productType: req.productType,
    orderType: req.orderType,
    quantity: req.quantity,
    pendingQuantity: req.quantity,
    filledQuantity: 0,
    price: req.price || 0,
    triggerPrice: req.triggerPrice || 0,
    status: 'OPEN',
    marginBlocked: marginRequired,
    validity: req.validity || 'DAY',
    tag: req.tag || null,
  });

  return {
    orderId: order.id,
    tradingSymbol: order.tradingSymbol,
    status: order.status,
    marginBlocked: order.marginBlocked,
    message: 'Order processed successfully',
  };
}

async function cancelOrder(userId, orderId) {
  const order = await Order.findByPk(orderId);
  if (!order) throw new Error(`Order not found: ${orderId}`);
  if (String(order.userId) !== String(userId)) throw new Error('Unauthorized to cancel this order');
  if (!order.isCancellable()) throw new Error(`Order is not in a cancellable state: ${order.status}`);

  await walletService.releaseMargin(userId, parseFloat(order.marginBlocked));

  order.status = 'CANCELLED';
  await order.save();

  return {
    orderId: order.id,
    tradingSymbol: order.tradingSymbol,
    status: order.status,
    marginBlocked: order.marginBlocked,
    message: 'Order processed successfully',
  };
}

module.exports = { placeOrder, cancelOrder };
