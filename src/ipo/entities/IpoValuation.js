const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('./Ipo');

const IpoValuation = sequelize.define('IpoValuation', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  ipoRefId: { type: DataTypes.STRING(80), field: 'ipo_ref_id', allowNull: false },
  metricName: { type: DataTypes.STRING(50), field: 'metric_name', allowNull: false },
  value: { type: DataTypes.STRING(30) },
  seq: { type: DataTypes.INTEGER },
}, {
  tableName: 'ipo_valuations',
  timestamps: false,
});

IpoValuation.belongsTo(Ipo, { foreignKey: 'ipo_ref_id', as: 'ipo' });
Ipo.hasMany(IpoValuation, { foreignKey: 'ipo_ref_id', as: 'valuations' });

module.exports = IpoValuation;
