const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('./Ipo');

const IpoStatusRecord = sequelize.define('IpoStatusRecord', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  ipoRefId: { type: DataTypes.STRING(80), field: 'ipo_ref_id', allowNull: false },
  status: { type: DataTypes.STRING(20), allowNull: false },
  listingPrice: { type: DataTypes.DECIMAL(10, 2), field: 'listing_price' },
  recordedAt: { type: DataTypes.DATE, field: 'recorded_at', defaultValue: DataTypes.NOW },
}, {
  tableName: 'ipo_status',
  timestamps: false,
});

IpoStatusRecord.belongsTo(Ipo, { foreignKey: 'ipo_ref_id', as: 'ipo' });
Ipo.hasMany(IpoStatusRecord, { foreignKey: 'ipo_ref_id', as: 'statusRecords' });

module.exports = IpoStatusRecord;
