const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('./Ipo');

const IpoLotSize = sequelize.define('IpoLotSize', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  ipoRefId: { type: DataTypes.STRING(80), field: 'ipo_ref_id', allowNull: false },
  investorType: { type: DataTypes.STRING(50), field: 'investor_type', allowNull: false },
  label: { type: DataTypes.STRING(10) },
  lots: { type: DataTypes.INTEGER },
  shares: { type: DataTypes.INTEGER },
  price: { type: DataTypes.DECIMAL(14, 2) },
}, {
  tableName: 'ipo_lot_sizes',
  timestamps: false,
});

IpoLotSize.belongsTo(Ipo, { foreignKey: 'ipo_ref_id', as: 'ipo' });
Ipo.hasMany(IpoLotSize, { foreignKey: 'ipo_ref_id', as: 'lotSizes' });

module.exports = IpoLotSize;
