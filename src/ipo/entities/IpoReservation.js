const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('./Ipo');

const IpoReservation = sequelize.define('IpoReservation', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  ipoRefId: { type: DataTypes.STRING(80), field: 'ipo_ref_id', allowNull: false },
  categoryName: { type: DataTypes.STRING(50), field: 'category_name', allowNull: false },
  sharesOffered: { type: DataTypes.BIGINT, field: 'shares_offered' },
  amountCr: { type: DataTypes.DECIMAL(14, 2), field: 'amount_cr' },
  percentage: { type: DataTypes.STRING(10) },
  maxAllottees: { type: DataTypes.INTEGER, field: 'max_allottees' },
  seq: { type: DataTypes.INTEGER },
}, {
  tableName: 'ipo_reservation',
  timestamps: false,
});

IpoReservation.belongsTo(Ipo, { foreignKey: 'ipo_ref_id', as: 'ipo' });
Ipo.hasMany(IpoReservation, { foreignKey: 'ipo_ref_id', as: 'reservations' });

module.exports = IpoReservation;
