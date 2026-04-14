const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const SubscriptionPlan = require('./SubscriptionPlan');

const UserSubscription = sequelize.define('UserSubscription', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.BIGINT, allowNull: false, field: 'user_id' },
  planId: { type: DataTypes.BIGINT, allowNull: false, field: 'plan_id' },
  paymentReference: { type: DataTypes.STRING, allowNull: true, unique: true, field: 'payment_reference' },
  razorpayOrderId: { type: DataTypes.STRING, allowNull: true, field: 'razorpay_order_id' },
  razorpayPaymentId: { type: DataTypes.STRING, allowNull: true, field: 'razorpay_payment_id' },
  razorpaySignature: { type: DataTypes.STRING, allowNull: true, field: 'razorpay_signature' },
  status: {
    type: DataTypes.ENUM('PENDING', 'ACTIVE', 'CANCELLED', 'EXPIRED'),
    allowNull: false,
    defaultValue: 'PENDING',
  },
  startDate: { type: DataTypes.DATE, field: 'start_date' },
  endDate: { type: DataTypes.DATE, field: 'end_date' },
  createdAt: { type: DataTypes.DATE, field: 'created_at', defaultValue: DataTypes.NOW },
  updatedAt: { type: DataTypes.DATE, field: 'updated_at' },
}, {
  tableName: 'user_subscriptions',
  timestamps: false,
});

UserSubscription.belongsTo(SubscriptionPlan, { foreignKey: 'plan_id', as: 'plan' });
SubscriptionPlan.hasMany(UserSubscription, { foreignKey: 'plan_id' });

module.exports = UserSubscription;
