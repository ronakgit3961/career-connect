import express from 'express';
import { db } from '../db.js';
import { verifyToken, requireRole } from '../middleware/auth.js';

const router = express.Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/contact (Candidate Portfolio Contact Form - Public outreach)
router.post('/', (req, res) => {
  try {
    const {
      recruiterName,
      workEmail,
      companyName,
      roleOffered,
      jobType = 'Full-time',
      estimatedSalary = '',
      message
    } = req.body;

    if (!recruiterName || String(recruiterName).trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Recruiter name is required (minimum 2 characters).' });
    }

    if (!workEmail || !EMAIL_REGEX.test(String(workEmail).trim())) {
      return res.status(400).json({ success: false, message: 'Valid work email is required.' });
    }

    if (!companyName || String(companyName).trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Company name is required.' });
    }

    if (!roleOffered || String(roleOffered).trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Role offered is required.' });
    }

    if (!message || String(message).trim().length < 20) {
      return res.status(400).json({ success: false, message: 'Message must be at least 20 characters.' });
    }

    const id = `inquiry-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    const insert = db.prepare(`
      INSERT INTO contact_inquiries (
        id, recruiter_name, work_email, company_name, role_offered,
        job_type, estimated_salary, message, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insert.run(
      id,
      String(recruiterName).trim().slice(0, 120),
      String(workEmail).trim().toLowerCase().slice(0, 150),
      String(companyName).trim().slice(0, 120),
      String(roleOffered).trim().slice(0, 120),
      String(jobType || 'Full-time').trim().slice(0, 60),
      String(estimatedSalary || '').trim().slice(0, 100),
      String(message).trim().slice(0, 2000),
      now
    );

    const created = db.prepare('SELECT * FROM contact_inquiries WHERE id = ?').get(id);

    return res.status(201).json({
      success: true,
      message: 'Direct recruiter inquiry submitted successfully. The candidate has been notified!',
      inquiry: created
    });
  } catch (err) {
    console.error('[Submit Contact Inquiry Error]', err);
    return res.status(500).json({ success: false, message: 'Server error saving inquiry.' });
  }
});

// GET /api/contact (Recruiter Only - View incoming portfolio contact inquiries)
router.get('/', verifyToken, requireRole(['recruiter']), (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM contact_inquiries ORDER BY created_at DESC LIMIT 50').all();
    return res.json({
      success: true,
      count: rows.length,
      inquiries: rows
    });
  } catch (err) {
    console.error('[Get Contact Inquiries Error]', err);
    return res.status(500).json({ success: false, message: 'Server error retrieving inquiries.' });
  }
});

export default router;
