const { DataTypes } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const sequelize = require('../../config/database');

const Position = sequelize.define('Position', {
  id: { type: DataTypes.CHAR(36), primaryKey: true, defaultValue: () => uuidv4() },
  userId: { type: DataTypes.BIGINT, allowNull: false, field: 'user_id' },
  instrumentKey: { type: DataTypes.STRING, allowNull: false, field: 'instrument_key' },
  tradingSymbol: { type: DataTypes.STRING, allowNull: false, field: 'trading_symbol' },
  productType: { type: DataTypes.ENUM('CNC', 'MIS', 'NRML'), allowNull: false, field: 'product_type' },
  netQty: { type: DataTypes.INTEGER, defaultValue: 0, field: 'net_qty' },
  buyQty: { type: DataTypes.INTEGER, defaultValue: 0, field: 'buy_qty' },
  sellQty: { type: DataTypes.INTEGER, defaultValue: 0, field: 'sell_qty' },
  buyAvg: { type: DataTypes.DECIMAL(18, 4), defaultValue: '0.0000', field: 'buy_avg' },
  sellAvg: { type: DataTypes.DECIMAL(18, 4), defaultValue: '0.0000', field: 'sell_avg' },
  realizedPnl: { type: DataTypes.DECIMAL(18, 4), defaultValue: '0.0000', field: 'realized_pnl' },
  lastLtp: { type: DataTypes.DECIMAL(18, 4), defaultValue: '0.0000', field: 'last_ltp' },
  lotSize: { type: DataTypes.INTEGER, defaultValue: 1, field: 'lot_size' },
  updatedAt: { type: DataTypes.DATE, field: 'updated_at' },
}, {
  tableName: 'positions',
  timestamps: false,
  indexes: [
    { unique: true, fields: ['user_id', 'instrument_key', 'product_type'] },
  ],
  hooks: {
    beforeCreate: (p) => { p.updatedAt = new Date(); },
    beforeUpdate: (p) => { p.updatedAt = new Date(); },
  },
});

// Unrealized P&L — mirrors Position.getUnrealizedPnl(ltp) in Java
Position.prototype.getUnrealizedPnl = function (currentLtp) {
  const netQty = parseInt(this.netQty);
  if (netQty === 0 || !currentLtp || currentLtp === 0) return 0;

  const qty = Math.abs(netQty);
  const lot = parseInt(this.lotSize) || 1;

  if (netQty > 0) {
    return (parseFloat(currentLtp) - parseFloat(this.buyAvg)) * qty * lot;
  } else {
    return (parseFloat(this.sellAvg) - parseFloat(currentLtp)) * qty * lot;
  }
};

module.exports = Position;
