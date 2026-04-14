function getWelcomeTemplate(name, email) {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>Welcome to Live GMP</title></head>
<body style="font-family:Arial,sans-serif;background:#f4f4f4;padding:20px;">
  <div style="max-width:600px;margin:0 auto;background:#fff;padding:30px;border-radius:8px;">
    <h1 style="color:#1a1a2e;">Welcome to Live GMP, ${name}! 📈</h1>
    <p>Hi <strong>${name}</strong>,</p>
    <p>Thank you for joining <strong>Live GMP</strong> – your paper trading and IPO research platform.</p>
    <p>You can now:</p>
    <ul>
      <li>Practice trading with virtual ₹10,00,000</li>
      <li>Track IPO GMP in real time</li>
      <li>Compete on the leaderboard</li>
    </ul>
    <p style="margin-top:30px;">Happy Trading! 🚀</p>
    <p style="color:#888;font-size:12px;">You're receiving this because you registered with ${email}</p>
  </div>
</body>
</html>`;
}

module.exports = { getWelcomeTemplate };
