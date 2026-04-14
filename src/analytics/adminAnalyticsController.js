const express = require('express');
const router = express.Router();
const UserActivityLog = require('./UserActivityLog');
const User = require('../user/User');
const Role = require('../user/Role');
const userService = require('../user/userService');
const { requireAdmin } = require('../security/jwtMiddleware');
const { Op } = require('sequelize');
const sequelize = require('../config/database');
const UserSubscription = require('../subscription/UserSubscription');

// GET /admin/analytics/overview
router.get('/overview', requireAdmin, async (req, res) => {
  const [[totalUsersRow], [activeTodayRow], [activeWeekRow], [pendingSubsRow], [revenueRow]] = await Promise.all([
    sequelize.query(`SELECT COUNT(*) as count FROM users`, { type: sequelize.QueryTypes.SELECT }),
    sequelize.query(
      `SELECT COUNT(DISTINCT user_id) as count FROM user_activity_logs WHERE created_at >= CURDATE()`,
      { type: sequelize.QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT COUNT(DISTINCT user_id) as count FROM user_activity_logs WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)`,
      { type: sequelize.QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT COUNT(*) as count FROM user_subscriptions WHERE status = 'PENDING'`,
      { type: sequelize.QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT COALESCE(SUM(p.price), 0) as total FROM user_subscriptions s JOIN subscription_plans p ON s.plan_id = p.id WHERE s.status = 'ACTIVE'`,
      { type: sequelize.QueryTypes.SELECT }
    ),
  ]);

  res.json({
    totalUsers: parseInt(totalUsersRow.count),
    activeToday: parseInt(activeTodayRow.count),
    activeThisWeek: parseInt(activeWeekRow.count),
    pendingSubscriptions: parseInt(pendingSubsRow.count),
    totalRevenue: parseFloat(revenueRow.total || 0),
    day1Retention: 0,
    day7Retention: 0,
    day30Retention: 0,
  });
});

// GET /admin/analytics/user-growth
router.get('/user-growth', requireAdmin, async (req, res) => {
  const rows = await sequelize.query(
    `SELECT DATE(created_at) as date, COUNT(*) as signups
     FROM users
     WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
     GROUP BY DATE(created_at)
     ORDER BY date ASC`,
    { type: sequelize.QueryTypes.SELECT }
  );
  res.json(rows.map((r) => ({ date: r.date, signups: parseInt(r.signups) })));
});

// GET /admin/analytics/daily-active
router.get('/daily-active', requireAdmin, async (req, res) => {
  const rows = await sequelize.query(
    `SELECT DATE(created_at) as date, COUNT(DISTINCT user_id) as activeUsers
     FROM user_activity_logs
     WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
     GROUP BY DATE(created_at)
     ORDER BY date ASC`,
    { type: sequelize.QueryTypes.SELECT }
  );
  res.json(rows.map((r) => ({ date: r.date, activeUsers: parseInt(r.activeUsers) })));
});

// GET /admin/analytics/events
router.get('/events', requireAdmin, async (req, res) => {
  const rows = await sequelize.query(
    `SELECT event_type as event, COUNT(*) as count FROM user_activity_logs GROUP BY event_type ORDER BY count DESC`,
    { type: sequelize.QueryTypes.SELECT }
  );
  res.json(rows.map((r) => ({ event: r.event, count: parseInt(r.count) })));
});

// GET /admin/analytics/activity-feed?page=0&size=20&types[]=LOGIN
router.get('/activity-feed', requireAdmin, async (req, res) => {
  const { page = 0, size = 20, start, end } = req.query;
  let types = req.query.types;
  if (types && !Array.isArray(types)) types = [types];

  const where = {};
  if (types && types.length > 0) where.eventType = { [Op.in]: types };
  if (start || end) {
    where.createdAt = {};
    if (start) where.createdAt[Op.gte] = new Date(start);
    if (end) where.createdAt[Op.lte] = new Date(end);
  }

  const { count, rows } = await UserActivityLog.findAndCountAll({
    where,
    include: [{ model: User, as: 'user', attributes: ['username', 'email'] }],
    order: [['created_at', 'DESC']],
    limit: parseInt(size),
    offset: parseInt(page) * parseInt(size),
  });

  res.json({
    content: rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      username: r.user?.username || null,
      email: r.user?.email || null,
      eventType: r.eventType,
      metadata: r.metadata,
      createdAt: r.createdAt,
    })),
    totalElements: count,
    totalPages: Math.ceil(count / parseInt(size)),
    page: parseInt(page),
    size: parseInt(size),
  });
});

// GET /admin/analytics/users?page=0&size=20
router.get('/users', requireAdmin, async (req, res) => {
  const page = parseInt(req.query.page || '0');
  const size = parseInt(req.query.size || '20');
  const result = await userService.getAllUsers({ page, size });
  res.json({
    content: result.content.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      imageUrl: u.imageUrl || null,
      roles: (u.roles || []).map((r) => ({ id: r.id, name: r.name })),
      subscriptionEndAt: u.subcripstionEndAt || null,
    })),
    totalElements: result.totalElements,
    totalPages: Math.ceil(result.totalElements / size),
    page,
    size,
  });
});

// GET /admin/analytics/users/:userId/activity
router.get('/users/:userId/activity', requireAdmin, async (req, res) => {
  const { page = 0, size = 30 } = req.query;
  const { count, rows } = await UserActivityLog.findAndCountAll({
    where: { userId: req.params.userId },
    order: [['created_at', 'DESC']],
    limit: parseInt(size),
    offset: parseInt(page) * parseInt(size),
  });
  res.json({
    content: rows.map((r) => ({
      id: r.id,
      eventType: r.eventType,
      metadata: r.metadata,
      createdAt: r.createdAt,
    })),
    totalElements: count,
    totalPages: Math.ceil(count / parseInt(size)),
    page: parseInt(page),
    size: parseInt(size),
  });
});

// DELETE /admin/analytics/users/:userId
router.delete('/users/:userId', requireAdmin, async (req, res) => {
  await userService.deleteUser(req.params.userId);
  res.status(204).send();
});

// GET /admin/analytics/activity  (legacy — kept for backward compat)
router.get('/activity', requireAdmin, async (req, res) => {
  const { page = 0, size = 20, eventType } = req.query;
  const where = eventType ? { eventType } : {};
  const { count, rows } = await UserActivityLog.findAndCountAll({
    where,
    order: [['created_at', 'DESC']],
    limit: parseInt(size),
    offset: parseInt(page) * parseInt(size),
  });
  res.json({ content: rows, totalElements: count, totalPages: Math.ceil(count / parseInt(size)), page: parseInt(page), size: parseInt(size) });
});

// GET /admin/analytics/summary  (legacy)
router.get('/summary', requireAdmin, async (req, res) => {
  const [[signups], [logins], [totalUsers]] = await Promise.all([
    sequelize.query(
      `SELECT COUNT(*) as count FROM user_activity_logs WHERE event_type = 'SIGNUP'`,
      { type: sequelize.QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT COUNT(*) as count FROM user_activity_logs WHERE event_type = 'LOGIN'`,
      { type: sequelize.QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT COUNT(*) as count FROM users`,
      { type: sequelize.QueryTypes.SELECT }
    ),
  ]);
  res.json({
    totalSignups: parseInt(signups.count),
    totalLogins: parseInt(logins.count),
    totalUsers: parseInt(totalUsers.count),
  });
});

module.exports = router;
