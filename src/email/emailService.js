const { Resend } = require('resend');
const { getWelcomeTemplate } = require('./emailTemplates');
const logger = require('../config/logger');

const resend = new Resend(process.env.RESEND_API_KEY || '');
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

async function sendEmail(to, subject, html) {
  try {
    const data = await resend.emails.send({ from: FROM_EMAIL, to, subject, html });
    logger.info(`Email sent successfully to ${to}. ID: ${data.id}`);
  } catch (e) {
    logger.error(`Failed to send email to ${to}: ${e.message}`);
  }
}

async function sendWelcomeEmail(to, name) {
  const subject = `Welcome to Live GMP, ${name}! 📈`;
  const html = getWelcomeTemplate(name, to);
  return sendEmail(to, subject, html);
}

module.exports = { sendEmail, sendWelcomeEmail };
