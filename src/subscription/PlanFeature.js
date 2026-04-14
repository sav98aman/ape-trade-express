const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const SubscriptionPlan = require('./SubscriptionPlan');

// plan_features has no id column (Spring @ElementCollection) — composite PK
const PlanFeature = sequelize.define('PlanFeature', {
  planId: { type: DataTypes.BIGINT, field: 'plan_id', primaryKey: true },
  featureKey: { type: DataTypes.STRING, field: 'feature_key', primaryKey: true },
}, {
  tableName: 'plan_features',
  timestamps: false,
});

SubscriptionPlan.hasMany(PlanFeature, { foreignKey: 'plan_id', as: 'featureList' });
PlanFeature.belongsTo(SubscriptionPlan, { foreignKey: 'plan_id' });

module.exports = PlanFeature;
