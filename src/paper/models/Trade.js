const { DataTypes } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const sequelize = require('../../config/database');

const Trade = sequelize.define('Trade', {
  id: { type: DataTypes.CHAR(36), primaryKey: true, defaultValue: () => uuidv4() },
  orderId: { type: DataTypes.CHAR(36), allowNull: false, field: 'order_id' },
  userId: { type: DataTypes.BIGINT, allowNull: false, field: 'user_id' },
  instrumentKey: { type: DataTypes.STRING, allowNull: false, field: 'instrument_key' },
  tradingSymbol: { type: DataTypes.STRING, field: 'trading_symbol' },
  transactionType: { type: DataTypes.ENUM('BUY', 'SELL'), field: 'transaction_type' },
  productType: { type: DataTypes.ENUM('CNC', 'MIS', 'NRML'), field: 'product_type' },
  quantity: { type: DataTypes.INTEGER },
  executedPrice: { type: DataTypes.DECIMAL(18, 4), field: 'executed_price' },
  ltpAtFill: { type: DataTypes.DECIMAL(18, 4), field: 'ltp_at_fill' },
  executedAt: { type: DataTypes.DATE, field: 'executed_at' },
}, {
  tableName: 'trades',
  timestamps: false,
  hooks: {
    beforeCreate: (t) => { t.executedAt = new Date(); },
  },
});

module.exports = Trade;
