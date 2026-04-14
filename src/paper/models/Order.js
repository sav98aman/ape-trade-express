const { DataTypes } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const sequelize = require('../../config/database');

const Order = sequelize.define('Order', {
  id: { type: DataTypes.CHAR(36), primaryKey: true, defaultValue: () => uuidv4() },
  userId: { type: DataTypes.BIGINT, allowNull: false, field: 'user_id' },
  instrumentKey: { type: DataTypes.STRING, allowNull: false, field: 'instrument_key' },
  tradingSymbol: { type: DataTypes.STRING, allowNull: false, field: 'trading_symbol' },
  transactionType: { type: DataTypes.ENUM('BUY', 'SELL'), allowNull: false, field: 'transaction_type' },
  productType: { type: DataTypes.ENUM('CNC', 'MIS', 'NRML'), allowNull: false, field: 'product_type' },
  orderType: { type: DataTypes.ENUM('MARKET', 'LIMIT', 'SL', 'SL_M'), allowNull: false, field: 'order_type' },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  pendingQuantity: { type: DataTypes.INTEGER, field: 'pending_quantity' },
  filledQuantity: { type: DataTypes.INTEGER, defaultValue: 0, field: 'filled_quantity' },
  price: { type: DataTypes.DECIMAL(18, 4), defaultValue: '0.0000' },
  triggerPrice: { type: DataTypes.DECIMAL(18, 4), defaultValue: '0.0000', field: 'trigger_price' },
  averagePrice: { type: DataTypes.DECIMAL(18, 4), defaultValue: '0.0000', field: 'average_price' },
  status: {
    type: DataTypes.ENUM('OPEN', 'PENDING', 'FILLED', 'PARTIALLY_FILLED', 'CANCELLED', 'REJECTED'),
    defaultValue: 'PENDING',
  },
  rejectReason: { type: DataTypes.STRING, field: 'reject_reason' },
  marginBlocked: { type: DataTypes.DECIMAL(18, 2), defaultValue: '0.00', field: 'margin_blocked' },
  placedAt: { type: DataTypes.DATE, field: 'placed_at' },
  updatedAt: { type: DataTypes.DATE, field: 'updated_at' },
  filledAt: { type: DataTypes.DATE, field: 'filled_at' },
  validity: { type: DataTypes.STRING(10), defaultValue: 'DAY' },
  isAutoSquareOff: { type: DataTypes.BOOLEAN, defaultValue: false, field: 'is_auto_square_off' },
  tag: { type: DataTypes.STRING },
}, {
  tableName: 'orders',
  timestamps: false,
  hooks: {
    beforeCreate: (o) => {
      o.placedAt = new Date();
      o.updatedAt = new Date();
      if (o.pendingQuantity == null) o.pendingQuantity = o.quantity;
    },
    beforeUpdate: (o) => { o.updatedAt = new Date(); },
  },
});

Order.prototype.isCancellable = function () {
  return ['OPEN', 'PENDING'].includes(this.status);
};

module.exports = Order;
