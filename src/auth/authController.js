const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const User = require('../user/User');
const Role = require('../user/Role');
const roleService = require('../user/roleService');
const jwtService = require('../security/jwtService');
const googleTokenVerifier = require('./googleTokenVerifier');
const activityTrackingService = require('../analytics/activityTrackingService');
const emailService = require('../email/emailService');
const logger = require('../config/logger');

function buildUserSummary(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    imageUrl: user.imageUrl,
    roles: (user.roles || []).map(r => ({ id: r.id, name: r.name })),
  };
}

function successResponse(token, user) {
  return {
    accessToken: token,
    tokenType: 'Bearer',
    expiresInMinutes: jwtService.getExpirationMinutes(),
    user: buildUserSummary(user),
  };
}

// POST /auth/register
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'username, email and password are required' });
    }

    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, password: hashed });
    const role = await roleService.getOrCreate('ROLE_USER');
    await user.addRole(role);

    // Reload to get roles
    await user.reload({ include: [{ model: Role, as: 'roles', through: { attributes: [] } }] });

    const token = jwtService.generateToken(user.id, user.email);
    activityTrackingService.track(user, 'SIGNUP').catch(() => {});

    emailService.sendWelcomeEmail(user.email, user.username).catch(e =>
      logger.error(`Failed to send welcome email for ${user.email}: ${e.message}`)
    );

    return res.json(successResponse(token, user));
  } catch (e) {
    logger.error(`Error during user registration: ${e.message}`, e);
    res.status(500).json({ error: 'An unexpected error occurred during registration.' });
  }
});

// POST /auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const user = await User.findOne({
      where: { email },
      include: [{ model: Role, as: 'roles', through: { attributes: [] } }],
    });

    if (!user || !user.password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwtService.generateToken(user.id, user.email);
    activityTrackingService.track(user, 'LOGIN').catch(() => {});
    return res.json(successResponse(token, user));
  } catch (e) {
    logger.error(`Error during user login: ${e.message}`, e);
    res.status(500).json({ error: 'An unexpected error occurred during login.' });
  }
});

// POST /auth/google
router.post('/google', async (req, res) => {
  try {
    const { idToken } = req.body;
    if (!idToken) {
      return res.status(400).json({ error: 'idToken is required' });
    }

    let tokenInfo;
    try {
      tokenInfo = await googleTokenVerifier.verify(idToken);
    } catch (e) {
      logger.warn(`Google token verification failed: ${e.message}`);
      return res.status(401).json({ error: 'Invalid Google token' });
    }

    let user = await User.findOne({
      where: { email: tokenInfo.email },
      include: [{ model: Role, as: 'roles', through: { attributes: [] } }],
    });

    const isNew = !user;
    if (!user) {
      logger.info(`NEW GOOGLE USER: ${tokenInfo.email} is registering.`);
      user = await User.create({
        username: tokenInfo.name || tokenInfo.email,
        email: tokenInfo.email,
        imageUrl: tokenInfo.picture,
        password: null,
      });
      const role = await roleService.getOrCreate('ROLE_USER');
      await user.addRole(role);
      await user.reload({ include: [{ model: Role, as: 'roles', through: { attributes: [] } }] });

      emailService.sendWelcomeEmail(user.email, user.username).catch(e =>
        logger.error(`Failed to send welcome email for Google user ${user.email}: ${e.message}`)
      );
    } else {
      logger.info(`EXISTING GOOGLE USER: ${user.email} is logging in.`);
    }

    const token = jwtService.generateToken(user.id, user.email);
    activityTrackingService.track(user, 'LOGIN').catch(() => {});
    return res.json(successResponse(token, user));
  } catch (e) {
    logger.error(`Error during Google login: ${e.message}`, e);
    res.status(500).json({ error: 'An unexpected error occurred during Google login.' });
  }
});

module.exports = router;
