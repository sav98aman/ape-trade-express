const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const SubscriptionPlan = sequelize.define('SubscriptionPlan', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  planCode: { type: DataTypes.STRING, allowNull: false, unique: true, field: 'plan_code' },
  name: { type: DataTypes.STRING, allowNull: false },
  price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  durationDays: { type: DataTypes.INTEGER, allowNull: false, field: 'duration_days' },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'is_active' },
}, {
  tableName: 'subscription_plans',
  timestamps: false,
});

module.exports = SubscriptionPlan;
