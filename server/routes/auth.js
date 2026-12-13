import express from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { verifyToken, signAuthToken } from '../middleware/auth.js';

const router = express.Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sanitizeUser = (user) => {
  if (!user) return null;
  const { password, ...safe } = user;
  return {
    ...safe,
    resumeName: safe.resume_name || null
  };
};

// POST /api/auth/register
router.post('/register', (req, res) => {
  try {
    const { name, email, password, role = 'seeker', title, company } = req.body;

    if (!name || String(name).trim().length < 2 || String(name).trim().length > 100) {
      return res.status(400).json({ success: false, message: 'Full name is required (2–100 characters).' });
    }

    if (!email || !EMAIL_REGEX.test(String(email).trim())) {
      return res.status(400).json({ success: false, message: 'A valid email address is required.' });
    }

    if (!password || String(password).length < 6 || String(password).length > 128) {
      return res.status(400).json({ success: false, message: 'Password must be between 6 and 128 characters.' });
    }

    if (role !== undefined && role !== 'seeker' && role !== 'recruiter') {
      return res.status(400).json({ success: false, message: 'Role must be either "seeker" or "recruiter".' });
    }

    const normalizedRole = role === 'recruiter' ? 'recruiter' : 'seeker';
    const normalizedEmail = String(email).trim().toLowerCase();
    const cleanName = String(name).trim();

    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email address already exists.' });
    }

    const id = `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const hashedPassword = bcrypt.hashSync(String(password), 10);
    const now = new Date().toISOString();
    const avatar = normalizedRole === 'recruiter'
      ? 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80'
      : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80';

    const insertUser = db.prepare(`
      INSERT INTO users (id, name, email, password, role, title, company, avatar, resume_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertUser.run(
      id,
      cleanName,
      normalizedEmail,
      hashedPassword,
      normalizedRole,
      (title && String(title).trim()) || (normalizedRole === 'recruiter' ? 'Talent Partner' : 'Software Engineer'),
      (company && String(company).trim()) || (normalizedRole === 'recruiter' ? 'Tech Recruiter' : null),
      avatar,
      normalizedRole === 'seeker' ? `${cleanName.replace(/\s+/g, '_')}_Resume.pdf` : null,
      now
    );

    const newUser = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    const token = signAuthToken(newUser);

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      user: sanitizeUser(newUser)
    });
  } catch (err) {
    console.error('[Auth Register Error]', err);
    return res.status(500).json({ success: false, message: 'Server error registering user.' });
  }
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Both email and password are required.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(String(email).trim());
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = bcrypt.compareSync(String(password), user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = signAuthToken(user);

    return res.json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    console.error('[Auth Login Error]', err);
    return res.status(500).json({ success: false, message: 'Server error during login.' });
  }
});

// GET /api/auth/me
router.get('/me', verifyToken, (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.json({
      success: true,
      user: sanitizeUser(user)
    });
  } catch (err) {
    console.error('[Auth Me Error]', err);
    return res.status(500).json({ success: false, message: 'Server error retrieving user session.' });
  }
});

export default router;
