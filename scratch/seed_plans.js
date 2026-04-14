require('dotenv').config();
const sequelize = require('../src/config/database');
const SubscriptionPlan = require('../src/subscription/SubscriptionPlan');
const PlanFeature = require('../src/subscription/PlanFeature');

async function seed() {
  console.log('--- Cleaning Existing Plans ---');
  await SubscriptionPlan.destroy({ where: {}, truncate: false, cascade: true });
  
  console.log('--- Seeding New Plans ---');
  
  const plans = [
    {
      planCode: 'STARTER',
      name: 'Starter Alpha',
      price: 999.00,
      durationDays: 30,
      isActive: true,
      features: ['LTP_FEED', 'BASIC_ANALYTICS', 'IPO_TICKER']
    },
    {
      planCode: 'PRO',
      name: 'Professional Intel',
      price: 1999.00,
      durationDays: 30,
      isActive: true,
      features: ['LTP_FEED', 'BASIC_ANALYTICS', 'IPO_TICKER', 'UNLIMITED_PAPER_TRADE', 'PORTFOLIO_INSIGHTS']
    },
    {
      planCode: 'ELITE',
      name: 'Elite Terminal',
      price: 4999.00,
      durationDays: 365,
      isActive: true,
      features: ['LTP_FEED', 'BASIC_ANALYTICS', 'IPO_TICKER', 'UNLIMITED_PAPER_TRADE', 'PORTFOLIO_INSIGHTS', 'IPO_PREDICTIONS', 'ALGO_SIGNALS']
    }
  ];

  for (const pData of plans) {
    const { features, ...pInfo } = pData;
    const plan = await SubscriptionPlan.create(pInfo);
    console.log(`Created Plan: ${plan.name} (ID: ${plan.id})`);
    
    for (const fKey of features) {
      await PlanFeature.create({
        planId: plan.id,
        featureKey: fKey
      });
    }
    console.log(`  -> Added ${features.length} features.`);
  }

  console.log('--- Seeding Complete ---');
}

seed()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Seeding Failed:', err);
    process.exit(1);
  });
