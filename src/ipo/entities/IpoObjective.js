const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const Ipo = require('./Ipo');

const IpoObjective = sequelize.define('IpoObjective', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  ipoRefId: { type: DataTypes.STRING(80), field: 'ipo_ref_id' },
  description: { type: DataTypes.TEXT },
}, {
  tableName: 'ipo_objective',
  timestamps: false,
});

IpoObjective.belongsTo(Ipo, { foreignKey: 'ipo_ref_id', as: 'ipo' });
Ipo.hasMany(IpoObjective, { foreignKey: 'ipo_ref_id', as: 'objectives' });

module.exports = IpoObjective;
