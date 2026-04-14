const jwtService = require('./jwtService');
const User = require('../user/User');
const Role = require('../user/Role');

// Attaches req.user if a valid JWT is present. Does NOT block unauthenticated requests.
async function jwtAuthFilter(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) return next();

  const token = authHeader.substring(7).trim();
  if (!jwtService.isTokenValid(token)) return next();

  try {
    const userId = jwtService.extractUserId(token);
    const user = await User.findByPk(userId, {
      include: [{ model: Role, as: 'roles', through: { attributes: [] } }],
    });
    if (user) req.user = user;
  } catch (e) {
    // Invalid token — continue unauthenticated
  }
  next();
}

// Requires an authenticated user, returns 401 otherwise.
function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required' });
  }
  next();
}

// Requires the ROLE_ADMIN role.
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required' });
  }
  const isAdmin = req.user.roles && req.user.roles.some(r => r.name === 'ROLE_ADMIN');
  if (!isAdmin) {
    return res.status(403).json({ error: 'Forbidden', message: 'Admin role required' });
  }
  next();
}

module.exports = { jwtAuthFilter, requireAuth, requireAdmin };
