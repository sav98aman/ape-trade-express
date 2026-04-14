const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('./Ipo');

const IpoFinancial = sequelize.define('IpoFinancial', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  ipoRefId: { type: DataTypes.STRING(80), field: 'ipo_ref_id' },
  periodLabel: { type: DataTypes.STRING(50), field: 'period_label' },
  periodEndDate: { type: DataTypes.DATEONLY, field: 'period_end_date' },
  revenue: { type: DataTypes.DECIMAL(18, 2) },
  pat: { type: DataTypes.DECIMAL(18, 2) },
  assets: { type: DataTypes.DECIMAL(18, 2) },
  netWorth: { type: DataTypes.DECIMAL(18, 2), field: 'net_worth' },
  borrowings: { type: DataTypes.DECIMAL(18, 2) },
}, {
  tableName: 'ipo_financial',
  timestamps: false,
});

IpoFinancial.belongsTo(Ipo, { foreignKey: 'ipo_ref_id', as: 'ipo' });
Ipo.hasMany(IpoFinancial, { foreignKey: 'ipo_ref_id', as: 'financials' });

module.exports = IpoFinancial;
