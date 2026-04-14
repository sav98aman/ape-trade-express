const Role = require('./Role');

async function getOrCreate(name) {
  const [role] = await Role.findOrCreate({ where: { name } });
  return role;
}

module.exports = { getOrCreate };
