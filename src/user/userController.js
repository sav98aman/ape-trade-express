const express = require('express');
const router = express.Router();
const userService = require('./userService');
const { requireAdmin } = require('../security/jwtMiddleware');

// Admin: list all users (paginated)
router.get('/', requireAdmin, async (req, res) => {
  const page = parseInt(req.query.page || '0');
  const size = parseInt(req.query.size || '20');
  const result = await userService.getAllUsers({ page, size });
  res.json(result);
});

// Admin: get user by id
router.get('/:id', requireAdmin, async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// Admin: delete user
router.delete('/:id', requireAdmin, async (req, res) => {
  await userService.deleteUser(req.params.id);
  res.status(204).send();
});

/**
 * Admin: assign multiple roles to a user
 *
 * PUT /api/users/:id/roles
 * Body:  { "roles": ["ROLE_USER", "ROLE_ADMIN"], "replace": false }
 *   - roles   : array of role name strings (required)
 *   - replace : if true, wipes existing roles first and sets only the provided ones
 *               if false (default), adds the new roles to existing ones
 *
 * Query alternative (comma-separated):
 *   PUT /api/users/:id/roles?roles=ROLE_USER,ROLE_ADMIN&replace=true
 */
router.put('/:id/roles', requireAdmin, async (req, res) => {
  try {
    // Support both body JSON and query-string
    const roleNames = (
      req.body?.roles ||
      (req.query.roles ? req.query.roles.split(',').map(r => r.trim()) : null)
    );

    if (!roleNames || !Array.isArray(roleNames) || roleNames.length === 0) {
      return res.status(400).json({ error: 'Provide "roles" as a non-empty array in the request body or as a comma-separated query param.' });
    }

    const replace = req.body?.replace === true || req.query.replace === 'true';
    const user = await userService.assignRoles(req.params.id, roleNames, replace);
    res.json(user);
  } catch (err) {
    const status = err.message.includes('not found') ? 404 : 500;
    res.status(status).json({ error: err.message });
  }
});

/**
 * Admin: remove a single role from a user
 *
 * DELETE /api/users/:id/roles/:roleName
 * e.g.  DELETE /api/users/5/roles/ROLE_ADMIN
 */
router.delete('/:id/roles/:roleName', requireAdmin, async (req, res) => {
  try {
    const user = await userService.removeRole(req.params.id, req.params.roleName);
    res.json(user);
  } catch (err) {
    const status = err.message.includes('not found') ? 404 : 500;
    res.status(status).json({ error: err.message });
  }
});

module.exports = router;
