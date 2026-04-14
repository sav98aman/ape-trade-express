const express = require('express');
const router = express.Router();
const User = require('./User');
const Role = require('./Role');
const VirtualWallet = require('../paper/models/VirtualWallet');
const { requireAuth } = require('../security/jwtMiddleware');

// GET /user/me
router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findByPk(req.user.id, {
    include: [{ model: Role, as: 'roles', through: { attributes: [] } }],
    attributes: { exclude: ['password'] },
  });

  const wallet = await VirtualWallet.findOne({ where: { userId: req.user.id } });

  res.json({
    id: user.id,
    username: user.username,
    email: user.email,
    imageUrl: user.imageUrl,
    roles: (user.roles || []).map(r => ({ id: r.id, name: r.name })),
    subcripstionEndAt: user.subcripstionEndAt,
    virtualBalance: wallet ? parseFloat(wallet.totalBalance) : 1000000,
  });
});

// PUT /user/update
router.put('/update', requireAuth, async (req, res) => {
  const { username, imageUrl } = req.body;
  const user = await User.findByPk(req.user.id);
  if (username) user.username = username;
  if (imageUrl) user.imageUrl = imageUrl;
  await user.save();

  await user.reload({ include: [{ model: Role, as: 'roles', through: { attributes: [] } }] });
  res.json({
    id: user.id,
    username: user.username,
    email: user.email,
    imageUrl: user.imageUrl,
    roles: (user.roles || []).map(r => ({ id: r.id, name: r.name })),
  });
});

module.exports = router;
