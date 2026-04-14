const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || '7f8a9d1c2b3e4f5a6b7c8d9e0f1a2b3c4d5e6f7g8h9i0j1k2l3m4n5o6p';
const EXPIRATION_MINUTES = parseInt(process.env.JWT_EXPIRATION_MINUTES || '120');

function generateToken(userId, email) {
  return jwt.sign(
    { sub: String(userId), email },
    SECRET,
    { expiresIn: EXPIRATION_MINUTES * 60 }
  );
}

function extractUserId(token) {
  const payload = jwt.verify(token, SECRET);
  return parseInt(payload.sub);
}

function isTokenValid(token) {
  try {
    jwt.verify(token, SECRET);
    return true;
  } catch {
    return false;
  }
}

function getExpirationMinutes() {
  return EXPIRATION_MINUTES;
}

module.exports = { generateToken, extractUserId, isTokenValid, getExpirationMinutes };
