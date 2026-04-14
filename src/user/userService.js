const User = require('./User');
const Role = require('./Role');

async function getAllUsers({ page = 0, size = 20 } = {}) {
  const { count, rows } = await User.findAndCountAll({
    include: [{ model: Role, as: 'roles', through: { attributes: [] } }],
    attributes: { exclude: ['password'] },
    limit: size,
    offset: page * size,
  });
  return { content: rows, totalElements: count, totalPages: Math.ceil(count / size), page, size };
}

async function getUserById(id) {
  return User.findByPk(id, {
    include: [{ model: Role, as: 'roles', through: { attributes: [] } }],
    attributes: { exclude: ['password'] },
  });
}

async function deleteUser(id) {
  await User.destroy({ where: { id } });
}

/**
 * Assign multiple roles to a user.
 * @param {number|string} userId
 * @param {string[]} roleNames  e.g. ['ROLE_USER', 'ROLE_ADMIN']
 * @param {boolean} replace     if true, replaces ALL existing roles; if false, adds to existing
 */
async function assignRoles(userId, roleNames, replace = false) {
  const user = await User.findByPk(userId, {
    include: [{ model: Role, as: 'roles', through: { attributes: [] } }],
    attributes: { exclude: ['password'] },
  });
  if (!user) throw new Error('User not found');

  // Upsert each role name so it exists in the roles table
  const roles = await Promise.all(
    roleNames.map(name => Role.findOrCreate({ where: { name } }).then(([r]) => r))
  );

  if (replace) {
    await user.setRoles(roles);
  } else {
    await user.addRoles(roles);
  }

  return User.findByPk(userId, {
    include: [{ model: Role, as: 'roles', through: { attributes: [] } }],
    attributes: { exclude: ['password'] },
  });
}

/**
 * Remove a single role from a user.
 * @param {number|string} userId
 * @param {string} roleName  e.g. 'ROLE_ADMIN'
 */
async function removeRole(userId, roleName) {
  const user = await User.findByPk(userId);
  if (!user) throw new Error('User not found');

  const role = await Role.findOne({ where: { name: roleName } });
  if (!role) throw new Error(`Role '${roleName}' not found`);

  await user.removeRole(role);

  return User.findByPk(userId, {
    include: [{ model: Role, as: 'roles', through: { attributes: [] } }],
    attributes: { exclude: ['password'] },
  });
}

module.exports = { getAllUsers, getUserById, deleteUser, assignRoles, removeRole };
