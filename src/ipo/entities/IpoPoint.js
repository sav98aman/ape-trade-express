const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('./Ipo');

const IpoPoint = sequelize.define('IpoPoint', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  ipoRefId: { type: DataTypes.STRING(80), field: 'ipo_ref_id' },
  pointType: { type: DataTypes.STRING(50), field: 'point_type' },
  pointText: { type: DataTypes.TEXT, field: 'point_text' },
}, {
  tableName: 'ipo_point',
  timestamps: false,
});

IpoPoint.belongsTo(Ipo, { foreignKey: 'ipo_ref_id', as: 'ipo' });
Ipo.hasMany(IpoPoint, { foreignKey: 'ipo_ref_id', as: 'points' });

module.exports = IpoPoint;
