const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const VirtualWallet = sequelize.define('VirtualWallet', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.BIGINT, allowNull: false, unique: true, field: 'user_id' },
  totalBalance: {
    type: DataTypes.DECIMAL(18, 2),
    allowNull: false,
    defaultValue: '1000000.00',
    field: 'total_balance',
  },
  usedMargin: {
    type: DataTypes.DECIMAL(18, 2),
    allowNull: false,
    defaultValue: '0.00',
    field: 'used_margin',
  },
  lastUpdated: { type: DataTypes.DATE, field: 'last_updated' },
}, {
  tableName: 'virtual_wallet',
  timestamps: false,
  hooks: {
    beforeCreate: (w) => { w.lastUpdated = new Date(); },
    beforeUpdate: (w) => { w.lastUpdated = new Date(); },
  },
});

VirtualWallet.prototype.getAvailableMargin = function () {
  return parseFloat(this.totalBalance) - parseFloat(this.usedMargin);
};

const User = require('../../user/User');
VirtualWallet.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = VirtualWallet;
