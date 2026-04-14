const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const UserActivityLog = sequelize.define('UserActivityLog', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.BIGINT, allowNull: false, field: 'user_id' },
  eventType: { type: DataTypes.STRING(100), allowNull: false, field: 'event_type' },
  metadata: { type: DataTypes.TEXT },
  createdAt: { type: DataTypes.DATE, field: 'created_at' },
}, {
  tableName: 'user_activity_logs',
  timestamps: true,
  updatedAt: false,
});

// Associate with User for activity feed lookups
const User = require('../user/User');
UserActivityLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = UserActivityLog;
