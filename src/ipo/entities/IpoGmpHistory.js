const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('./Ipo');

const IpoGmpHistory = sequelize.define('IpoGmpHistory', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  ipoRefId: { type: DataTypes.STRING(80), field: 'ipo_ref_id' },
  gmpDate: { type: DataTypes.DATEONLY, field: 'gmp_date' },
  gmpPrice: { type: DataTypes.DECIMAL(10, 2), field: 'gmp_price' },
  estimatedListingPct: { type: DataTypes.DECIMAL(8, 2), field: 'estimated_listing_pct' },
}, {
  tableName: 'ipo_gmp_history',
  timestamps: false,
});

IpoGmpHistory.belongsTo(Ipo, { foreignKey: 'ipo_ref_id', as: 'ipo' });
Ipo.hasMany(IpoGmpHistory, { foreignKey: 'ipo_ref_id', as: 'gmpHistory' });

module.exports = IpoGmpHistory;
