const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Role = require('./Role');

const User = sequelize.define('User', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  username: { type: DataTypes.STRING },
  email: { type: DataTypes.STRING, allowNull: false, unique: true },
  imageUrl: { type: DataTypes.STRING, field: 'image_url' },
  password: { type: DataTypes.STRING },
  subcripstionEndAt: { type: DataTypes.DATE, field: 'subcripston_end_at' },
}, {
  tableName: 'users',
  timestamps: false,
});

// Many-to-Many with roles — timestamps: false because existing table has no timestamp columns
const UserRole = sequelize.define('user_roles', {}, { timestamps: false });

User.belongsToMany(Role, {
  through: UserRole,
  foreignKey: 'user_id',
  otherKey: 'role_id',
  as: 'roles',
});
Role.belongsToMany(User, {
  through: UserRole,
  foreignKey: 'role_id',
  otherKey: 'user_id',
});

module.exports = User;
