const VirtualWallet = require('../models/VirtualWallet');
const sequelize = require('../../config/database');

async function getOrCreateWallet(userId) {
  const [wallet] = await VirtualWallet.findOrCreate({
    where: { userId },
    defaults: {
      userId,
      totalBalance: '1000000.00',
      usedMargin: '0.00',
    },
  });
  return wallet;
}

// Atomic margin block using row-level update with conditional check
async function blockMargin(userId, amount) {
  const [updated] = await sequelize.query(
    `UPDATE virtual_wallet
     SET used_margin = used_margin + :amount
     WHERE user_id = :userId AND (total_balance - used_margin) >= :amount`,
    { replacements: { userId, amount }, type: sequelize.QueryTypes.UPDATE }
  );
  return updated > 0;
}

async function releaseMargin(userId, amount) {
  await sequelize.query(
    `UPDATE virtual_wallet SET used_margin = used_margin - :amount WHERE user_id = :userId`,
    { replacements: { userId, amount }, type: sequelize.QueryTypes.UPDATE }
  );
}

async function updateBalance(userId, pnlAmount) {
  const wallet = await getOrCreateWallet(userId);
  wallet.totalBalance = (parseFloat(wallet.totalBalance) + parseFloat(pnlAmount)).toFixed(2);
  await wallet.save();
}

module.exports = { getOrCreateWallet, blockMargin, releaseMargin, updateBalance };
