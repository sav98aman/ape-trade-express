const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('./Ipo');

const IpoSubscriptionDaily = sequelize.define('IpoSubscriptionDaily', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  ipoRefId: { type: DataTypes.STRING(80), field: 'ipo_ref_id' },
  subscriptionDate: { type: DataTypes.DATEONLY, field: 'subscription_date' },
  category: { type: DataTypes.STRING(50) },
  subscriptionValue: { type: DataTypes.DECIMAL(14, 4), field: 'subscription_value' },
  recordedAt: { type: DataTypes.DATE, field: 'recorded_at' },
}, {
  tableName: 'ipo_subscription_daily',
  timestamps: false,
});

IpoSubscriptionDaily.belongsTo(Ipo, { foreignKey: 'ipo_ref_id', as: 'ipo' });
Ipo.hasMany(IpoSubscriptionDaily, { foreignKey: 'ipo_ref_id', as: 'subscriptionHistory' });

module.exports = IpoSubscriptionDaily;
