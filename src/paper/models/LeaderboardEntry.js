const { DataTypes } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const sequelize = require('../../config/database');

const LeaderboardEntry = sequelize.define('LeaderboardEntry', {
  id: { type: DataTypes.CHAR(36), primaryKey: true, defaultValue: () => uuidv4() },
  userId: { type: DataTypes.BIGINT, allowNull: false, field: 'user_id' },
  periodType: { type: DataTypes.STRING(20), allowNull: false, field: 'period_type' }, // DAILY,WEEKLY,MONTHLY,ALL_TIME
  periodKey: { type: DataTypes.STRING(20), allowNull: false, field: 'period_key' },   // e.g. 2026-04-04
  totalPnl: { type: DataTypes.DECIMAL(18, 4), defaultValue: '0.0000', field: 'total_pnl' },
  realizedPnl: { type: DataTypes.DECIMAL(18, 4), defaultValue: '0.0000', field: 'realized_pnl' },
  unrealizedPnl: { type: DataTypes.DECIMAL(18, 4), defaultValue: '0.0000', field: 'unrealized_pnl' },
  tradeCount: { type: DataTypes.INTEGER, defaultValue: 0, field: 'trade_count' },
  winRate: { type: DataTypes.DECIMAL(5, 2), defaultValue: '0.00', field: 'win_rate' },
  leaderboardPosition: { type: DataTypes.INTEGER, field: 'leaderboard_position' },
  updatedAt: { type: DataTypes.DATE, field: 'updated_at' },
}, {
  tableName: 'leaderboard_entries',
  timestamps: false,
  indexes: [
    { unique: true, fields: ['user_id', 'period_type', 'period_key'] },
  ],
  hooks: {
    beforeCreate: (e) => { e.updatedAt = new Date(); },
    beforeUpdate: (e) => { e.updatedAt = new Date(); },
  },
});

const User = require('../../user/User');
LeaderboardEntry.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = LeaderboardEntry;
