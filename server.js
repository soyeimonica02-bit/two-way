const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config();
const nodemailer = require('nodemailer');

// ==========================================
// EMAIL TRANSPORT CONFIGURATION
// ==========================================
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.ethereal.email',
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

async function sendEmail(to, subject, html) {
  try {
    if (!process.env.SMTP_USER) {
      console.log(`\n--- [SIMULATED EMAIL to ${to}] --- \nSubject: ${subject}\nBody: ${html}\n----------------------------------\n`);
      return;
    }
    await transporter.sendMail({
      from: `"Two-Way Support" <${process.env.SMTP_USER || 'no-reply@two-way.app'}>`,
      to,
      subject,
      html
    });
    console.log(`Email sent successfully to ${to}`);
  } catch (error) {
    console.error(`Failed to send email to ${to}:`, error);
  }
}

const port = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// ==========================================
// FILE-BASED DATABASE (db.json)
// ==========================================
const DB_PATH = path.join(__dirname, 'db.json');

function initDb() {
  if (!fs.existsSync(DB_PATH)) {
    const initialData = {
      users: {}, // email -> user profile, password hash, role, age, id, 2fa, coachSettings, themes, customThemes, parentProfile
      connections: [], // { from, to, status: 'pending' | 'accepted' }
      history: {}, // userId -> array of history items
      verificationCodes: {}, // email -> { code, type, expires }
      sessions: {} // token -> email
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initialData, null, 2), 'utf-8');
  }
}
initDb();

function readDb() {
  try {
    const data = fs.readFileSync(DB_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error reading DB, re-initializing...', err);
    initDb();
    return readDb();
  }
}

function writeDb(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing DB:', err);
  }
}

// Helper: Generate clean unique ID (e.g. TW-8H4K2P91)
function generateUniqueId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = 'TW-';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Helper: Session Auth Guard
function getEmailFromToken(req) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return null;
  const token = authHeader.replace('Bearer ', '').trim();
  const db = readDb();
  return db.sessions[token] || null;
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  // CORS Setup
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Parse request body helper
  const parseBody = () => {
    return new Promise((resolve) => {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch {
          resolve({});
        }
      });
    });
  };

  const jsonResponse = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };

  // ==========================================
  // API ROUTING
  // ==========================================
  
  // 1. SIGNUP
  if (req.url === '/api/auth/signup' && req.method === 'POST') {
    const { email, password, role, age, name, username, birthday, gender } = await parseBody();
    if (!email || !password || !role || !name) {
      return jsonResponse(400, { error: 'Missing registration details.' });
    }
    if (role === 'teen' && (!age || parseInt(age) < 13)) {
      return jsonResponse(400, { error: 'Minimum age requirement is 13 years.' });
    }

    const db = readDb();
    if (db.users[email]) {
      return jsonResponse(400, { error: 'Email address already registered.' });
    }

    // Generate 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    db.verificationCodes[email] = {
      code,
      type: 'signup',
      expires: Date.now() + 10 * 60 * 1000, // 10 mins
      tempUser: { name, username, email, password, role, age: role === 'teen' ? parseInt(age) : null, birthday, gender }
    };
    writeDb(db);
    
    await sendEmail(
      email,
      'Welcome to Two-Way! Verify your email',
      `<h1>Welcome to Two-Way!</h1><p>Your verification code is: <strong style="font-size: 24px;">${code}</strong></p><p>This code will expire in 10 minutes.</p>`
    );
    return jsonResponse(200, { message: 'Verification code sent.' });
  }

  // 2. VERIFY CODE
  if (req.url === '/api/auth/verify' && req.method === 'POST') {
    const { email, code } = await parseBody();
    const db = readDb();
    const entry = db.verificationCodes[email];

    if (!entry || entry.code !== code || entry.expires < Date.now()) {
      return jsonResponse(400, { error: 'Invalid or expired verification code.' });
    }

    // Complete register
    const temp = entry.tempUser;
    const token = crypto.randomBytes(32).toString('hex');
    const uniqueId = generateUniqueId();

    const newUser = {
      name: temp.name,
      username: temp.username || temp.name.split(' ')[0],
      email: temp.email,
      password: temp.password, // Simulation: simple password comparison
      role: temp.role,
      age: temp.age,
      birthday: temp.birthday,
      gender: temp.gender,
      id: uniqueId,
      twoFactorEnabled: false,
      subscription: 'free', // default subscription
      coachSettings: {
        name: 'Nova', // Default AI
        personality: 'Gentle Coach'
      },
      parentProfile: null,
      themes: {
        current: 'light',
        custom: []
      }
    };

    db.users[email] = newUser;
    db.sessions[token] = email;
    delete db.verificationCodes[email];
    writeDb(db);

    return jsonResponse(200, { message: 'Account verified successfully.', token, user: { name: newUser.name, email: newUser.email, role: newUser.role, id: newUser.id, subscription: newUser.subscription, coachSettings: newUser.coachSettings } });
  }

  // 3. RESEND CODE
  if (req.url === '/api/auth/resend' && req.method === 'POST') {
    const { email } = await parseBody();
    const db = readDb();
    const entry = db.verificationCodes[email];

    if (!entry) {
      return jsonResponse(400, { error: 'No verification session found for this email.' });
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    entry.code = code;
    entry.expires = Date.now() + 10 * 60 * 1000;
    writeDb(db);

    await sendEmail(
      email,
      'Two-Way: Your new verification code',
      `<h1>Two-Way Verification</h1><p>Your new verification code is: <strong style="font-size: 24px;">${code}</strong></p><p>This code will expire in 10 minutes.</p>`
    );
    return jsonResponse(200, { message: 'Verification code resent.' });
  }

  // 4. LOGIN
  if (req.url === '/api/auth/login' && req.method === 'POST') {
    const { email, password } = await parseBody();
    const db = readDb();
    const user = db.users[email];

    if (!user || user.password !== password) {
      return jsonResponse(401, { error: 'Invalid email or password.' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    db.sessions[token] = email;
    writeDb(db);

    return jsonResponse(200, {
      token,
      user: {
        name: user.name,
        email: user.email,
        role: user.role,
        id: user.id,
        subscription: user.subscription,
        coachSettings: user.coachSettings,
        parentProfile: user.parentProfile,
        themes: user.themes
      }
    });
  }

  // 5. FORGOT PASSWORD
  if (req.url === '/api/auth/forgot-password' && req.method === 'POST') {
    const { email } = await parseBody();
    const db = readDb();
    if (!db.users[email]) {
      return jsonResponse(400, { error: 'Email not found.' });
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    db.verificationCodes[email] = {
      code,
      type: 'reset',
      expires: Date.now() + 10 * 60 * 1000
    };
    writeDb(db);

    await sendEmail(
      email,
      'Two-Way: Password Reset',
      `<h1>Password Reset Request</h1><p>Your password reset code is: <strong style="font-size: 24px;">${code}</strong></p><p>This code will expire in 10 minutes.</p>`
    );
    return jsonResponse(200, { message: 'Reset code sent.' });
  }

  // 6. RESET PASSWORD
  if (req.url === '/api/auth/reset-password' && req.method === 'POST') {
    const { email, code, newPassword } = await parseBody();
    const db = readDb();
    const entry = db.verificationCodes[email];

    if (!entry || entry.code !== code || entry.expires < Date.now() || entry.type !== 'reset') {
      return jsonResponse(400, { error: 'Invalid or expired reset code.' });
    }

    db.users[email].password = newPassword;
    delete db.verificationCodes[email];
    writeDb(db);

    return jsonResponse(200, { message: 'Password reset successfully.' });
  }

  // 7. GET PROFILE
  if (req.url === '/api/profile/get' && req.method === 'GET') {
    const email = getEmailFromToken(req);
    if (!email) return jsonResponse(401, { error: 'Unauthorized.' });

    const db = readDb();
    const user = db.users[email];
    return jsonResponse(200, { user });
  }

  // 8. UPDATE PROFILE
  if (req.url === '/api/profile/update' && req.method === 'POST') {
    const email = getEmailFromToken(req);
    if (!email) return jsonResponse(401, { error: 'Unauthorized.' });

    const updates = await parseBody();
    const db = readDb();
    
    // Safety check: Prevent modifying the locked role
    if (updates.role && updates.role !== db.users[email].role) {
      return jsonResponse(400, { error: 'Role cannot be changed. Contact support to modify your account role.' });
    }

    // Merge changes
    db.users[email] = { ...db.users[email], ...updates };
    writeDb(db);

    return jsonResponse(200, { message: 'Profile updated successfully.', user: db.users[email] });
  }

  // 9. SEND CONNECTION REQUEST
  if (req.url === '/api/connections/send' && req.method === 'POST') {
    const email = getEmailFromToken(req);
    if (!email) return jsonResponse(401, { error: 'Unauthorized.' });

    const { targetId } = await parseBody();
    const db = readDb();
    const user = db.users[email];

    // Find target user by ID
    let targetEmail = null;
    for (const [em, u] of Object.entries(db.users)) {
      if (u.id === targetId) {
        targetEmail = em;
        break;
      }
    }

    if (!targetEmail) {
      return jsonResponse(404, { error: 'User with this ID not found.' });
    }
    if (targetEmail === email) {
      return jsonResponse(400, { error: 'You cannot connect to yourself.' });
    }

    // Limit check on connection
    const currentConns = db.connections.filter(c => (c.from === email || c.to === email) && c.status === 'accepted');
    const limit = user.subscription === 'free' ? 2 : (user.subscription === 'premium' ? 10 : 9999);
    if (currentConns.length >= limit) {
      return jsonResponse(400, { error: `Connection limit reached (${limit}). Upgrade your subscription tier to add more.` });
    }

    // Check existing
    const exists = db.connections.find(c => (c.from === email && c.to === targetEmail) || (c.from === targetEmail && c.to === email));
    if (exists) {
      return jsonResponse(400, { error: 'Connection request already exists.' });
    }

    db.connections.push({
      from: email,
      to: targetEmail,
      status: 'pending'
    });
    writeDb(db);

    return jsonResponse(200, { message: 'Connection request sent.' });
  }

  // 10. RESPOND CONNECTION REQUEST
  if (req.url === '/api/connections/respond' && req.method === 'POST') {
    const email = getEmailFromToken(req);
    if (!email) return jsonResponse(401, { error: 'Unauthorized.' });

    const { requesterId, action } = await parseBody(); // requesterId is targetId, action: accept/decline
    const db = readDb();

    let requesterEmail = null;
    for (const [em, u] of Object.entries(db.users)) {
      if (u.id === requesterId) {
        requesterEmail = em;
        break;
      }
    }

    if (!requesterEmail) {
      return jsonResponse(404, { error: 'User not found.' });
    }

    const connIdx = db.connections.findIndex(c => c.from === requesterEmail && c.to === email && c.status === 'pending');
    if (connIdx === -1) {
      return jsonResponse(404, { error: 'No pending request found.' });
    }

    if (action === 'accept') {
      db.connections[connIdx].status = 'accepted';
      writeDb(db);
      return jsonResponse(200, { message: 'Connection request accepted.' });
    } else {
      db.connections.splice(connIdx, 1);
      writeDb(db);
      return jsonResponse(200, { message: 'Connection request declined.' });
    }
  }

  // 11. LIST CONNECTIONS
  if (req.url === '/api/connections/list' && req.method === 'GET') {
    const email = getEmailFromToken(req);
    if (!email) return jsonResponse(401, { error: 'Unauthorized.' });

    const db = readDb();
    const userList = [];
    const pendingList = [];

    db.connections.forEach(c => {
      if (c.status === 'accepted') {
        if (c.from === email) {
          const u = db.users[c.to];
          userList.push({ name: u.name, role: u.role, id: u.id });
        } else if (c.to === email) {
          const u = db.users[c.from];
          userList.push({ name: u.name, role: u.role, id: u.id });
        }
      } else if (c.status === 'pending' && c.to === email) {
        const u = db.users[c.from];
        pendingList.push({ name: u.name, role: u.role, id: u.id });
      }
    });

    return jsonResponse(200, { connections: userList, pending: pendingList });
  }

  // 12. SAVE HISTORY
  if (req.url === '/api/history/save' && req.method === 'POST') {
    const email = getEmailFromToken(req);
    if (!email) return jsonResponse(401, { error: 'Unauthorized.' });

    const item = await parseBody();
    const db = readDb();
    const userId = db.users[email].id;

    if (!db.history[userId]) {
      db.history[userId] = [];
    }

    // Limit check on 30-day history for free tier
    const user = db.users[email];
    if (user.subscription === 'free') {
      // Filter out histories older than 30 days
      const thirtyDaysAgo = Date.now() - 30 * 24 * 3600 * 1000;
      db.history[userId] = db.history[userId].filter(h => h.timestamp > thirtyDaysAgo);
    }

    db.history[userId].unshift(item);
    writeDb(db);
    return jsonResponse(200, { message: 'History saved.' });
  }

  // 13. LIST HISTORY
  if (req.url === '/api/history/list' && req.method === 'GET') {
    const email = getEmailFromToken(req);
    if (!email) return jsonResponse(401, { error: 'Unauthorized.' });

    const db = readDb();
    const user = db.users[email];
    const userId = user.id;
    let list = db.history[userId] || [];

    if (user.subscription === 'free') {
      const thirtyDaysAgo = Date.now() - 30 * 24 * 3600 * 1000;
      list = list.filter(h => h.timestamp > thirtyDaysAgo);
    }

    return jsonResponse(200, { history: list });
  }

  // 14. DYNAMIC AI ROUTE WITH USER CONTEXT
  if (req.url === '/api/ai' && req.method === 'POST') {
    const email = getEmailFromToken(req);
    // AI proxy supports anonymous signup fallback or authenticated sessions
    const db = readDb();
    const user = email ? db.users[email] : null;

    const { contents, systemInstruction } = await parseBody();

    if (!contents || !Array.isArray(contents)) {
      return jsonResponse(400, { error: 'Missing contents array.' });
    }

    // Context Injection for Memories
    let fullSystemInstruction = systemInstruction || '';
    if (user) {
      // Subscription limitations
      const currentMessagesCount = (db.history[user.id] || []).filter(h => h.type === 'coach').length;
      if (user.subscription === 'free' && currentMessagesCount > 25) {
        return jsonResponse(403, { error: 'Daily free AI limit reached. Upgrade to Premium for unlimited conversations.' });
      }

      let contextStr = `\n\n[USER PROFILE INFORMATION]\n`;
      contextStr += `- User Name: ${user.name}\n`;
      contextStr += `- User Role: ${user.role}\n`;
      
      if (user.coachSettings) {
        contextStr += `- Coach Name: ${user.coachSettings.name}\n`;
        contextStr += `- Coach Personality/Style: ${user.coachSettings.personality}\n`;
      }

      if (user.parentProfile) {
        const p = user.parentProfile;
        contextStr += `- Simulated Parent Profile:\n`;
        contextStr += `  * Relationship: ${p.relationship}\n`;
        contextStr += `  * Description tags: ${p.personalityTags?.join(', ') || 'N/A'}\n`;
        contextStr += `  * Reacts to conflict: ${p.conflictReaction || 'N/A'}\n`;
        contextStr += `  * Main source of conflict: ${p.conflictCause || 'N/A'}\n`;
        contextStr += `  * Targeted outcome: ${p.targetOutcome || 'N/A'}\n`;
      }

      // Add long-term memory of previous discussions
      const histories = db.history[user.id] || [];
      if (histories.length > 0) {
        contextStr += `\n- Summary of previous conversation topics:\n`;
        histories.slice(0, 4).forEach(h => {
          contextStr += `  * ${h.topic} (${new Date(h.timestamp).toLocaleDateString()})\n`;
        });
      }

      fullSystemInstruction += contextStr;
    }

    try {
      if (!GEMINI_API_KEY) {
        return jsonResponse(500, { error: 'Gemini API key is not configured on the server.' });
      }

      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;
      const payload = {
        contents,
        systemInstruction: {
          parts: [{ text: fullSystemInstruction }]
        }
      };

      const response = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok) {
        console.error('Gemini error:', data);
        return jsonResponse(response.status, { error: data.error?.message || 'Gemini error' });
      }

      const modelText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return jsonResponse(200, { reply: modelText });

    } catch (err) {
      console.error('Gemini Proxy Error:', err);
      return jsonResponse(500, { error: 'AI processing error: ' + err.message });
    }
  }

  // Static File Fallback
  const requestPath = req.url === '/' || req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0];
  const filePath = path.join(__dirname, requestPath);

  fs.readFile(filePath, (error, content) => {
    if (error) {
      const indexFilePath = path.join(__dirname, '/index.html');
      fs.readFile(indexFilePath, (err, indexContent) => {
        if (err) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(indexContent);
      });
      return;
    }

    const ext = path.extname(filePath);
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
});

server.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});