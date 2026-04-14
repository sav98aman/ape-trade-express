const axios = require('axios');
const logger = require('../config/logger');

const CLIENT_ID = () => process.env.GOOGLE_CLIENT_ID || '';

async function verify(idToken) {
  const clientId = CLIENT_ID();
  if (!clientId || clientId === 'your-google-client-id') {
    throw new Error('Google client ID is not configured');
  }

  let tokenInfo;
  try {
    const response = await axios.get(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      { timeout: 10000 }
    );
    tokenInfo = response.data;
  } catch (e) {
    logger.warn(`Google tokeninfo API failed: ${e.message}`);
    throw new Error('Invalid Google token');
  }

  if (!tokenInfo || !tokenInfo.email) {
    throw new Error('Invalid Google token: missing email');
  }

  // Google may return multiple client IDs in the aud field (comma-separated or array)
  const audiences = Array.isArray(tokenInfo.aud)
    ? tokenInfo.aud
    : String(tokenInfo.aud || '').split(',').map((s) => s.trim());

  if (!audiences.includes(clientId)) {
    logger.warn(`Google token audience mismatch. Expected: ${clientId}, Got: ${tokenInfo.aud}`);
    throw new Error('Invalid Google token: audience mismatch');
  }

  if (tokenInfo.email_verified === 'false' || tokenInfo.email_verified === false) {
    throw new Error('Google email not verified');
  }

  return {
    email: tokenInfo.email,
    name: tokenInfo.name || tokenInfo.email.split('@')[0],
    picture: tokenInfo.picture || null,
  };
}

module.exports = { verify };
