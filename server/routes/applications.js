import express from 'express';
import { db } from '../db.js';
import { verifyToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^(\+?\d{1,3}[-.\s]?)?(\(?\d{2,4}\)?[-.\s]?)?\d{3,4}[-.\s]?\d{3,4}$/;

function isValidHttpUrl(str) {
  if (!str) return true;
  try {
    const parsed = new URL(str);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatApplication(row) {
  if (!row) return null;
  return {
    id: row.id,
    jobId: row.job_id,
    jobTitle: row.job_title,
    company: row.company,
    userId: row.user_id,
    candidateName: row.candidate_name,
    candidateEmail: row.candidate_email,
    phone: row.phone,
    portfolioUrl: row.portfolio_url,
    resumeUrl: row.resume_url,
    coverNote: row.cover_note,
    status: row.status,
    matchScore: row.match_score,
    appliedAt: row.created_at
  };
}

// GET /api/applications
router.get('/', verifyToken, (req, res) => {
  try {
    const isRecruiter = req.user.role === 'recruiter';

    const rows = isRecruiter
      ? db.prepare('SELECT * FROM applications ORDER BY created_at DESC').all()
      : db.prepare('SELECT * FROM applications WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);

    return res.json({
      success: true,
      count: rows.length,
      applications: rows.map(formatApplication)
    });
  } catch (err) {
    console.error('[Get Applications Error]', err);
    return res.status(500).json({ success: false, message: 'Server error retrieving applications.' });
  }
});

// POST /api/applications (Candidate Only - Single Job Application)
router.post('/', verifyToken, requireRole(['seeker']), (req, res) => {
  try {
    const {
      jobId,
      candidateName,
      candidateEmail,
      phone = '',
      portfolioUrl = '',
      resumeUrl = 'Resume.pdf',
      coverNote = ''
    } = req.body;

    if (!jobId) {
      return res.status(400).json({ success: false, message: 'Job ID is required.' });
    }

    const job = db.prepare('SELECT id, title, company FROM jobs WHERE id = ?').get(jobId);
    if (!job) {
      return res.status(404).json({ success: false, message: `Job vacancy #${jobId} not found.` });
    }

    const resolvedName = (candidateName && String(candidateName).trim()) || req.user.name || '';
    const resolvedEmail = (candidateEmail && String(candidateEmail).trim()) || req.user.email || '';

    if (resolvedName.length < 2) {
      return res.status(400).json({ success: false, message: 'Full name is required (minimum 2 characters).' });
    }

    if (!EMAIL_REGEX.test(resolvedEmail)) {
      return res.status(400).json({ success: false, message: 'Valid email is required.' });
    }

    if (phone && String(phone).trim() && !PHONE_REGEX.test(String(phone).trim())) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
    }

    if (portfolioUrl && String(portfolioUrl).trim() && !isValidHttpUrl(String(portfolioUrl).trim())) {
      return res.status(400).json({ success: false, message: 'Please enter a valid portfolio URL starting with http:// or https://.' });
    }

    const userId = req.user.id;

    // Duplicate Application Check
    const existing = db
      .prepare('SELECT id, created_at FROM applications WHERE user_id = ? AND job_id = ?')
      .get(userId, jobId);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `You have already applied for this position on ${new Date(existing.created_at).toLocaleDateString()}. Duplicate applications are not permitted.`
      });
    }

    const id = `app-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const matchScore = Math.floor(Math.random() * 15) + 85;

    const insertTx = db.transaction(() => {
      db.prepare(`
        INSERT INTO applications (
          id, job_id, job_title, company, user_id, candidate_name,
          candidate_email, phone, portfolio_url, resume_url, cover_note,
          status, match_score, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        job.id,
        job.title,
        job.company,
        userId,
        resolvedName,
        resolvedEmail.toLowerCase(),
        String(phone || '').trim(),
        String(portfolioUrl || '').trim(),
        String(resumeUrl || 'Resume.pdf').trim(),
        String(coverNote || '').trim(),
        'Applied',
        matchScore,
        now
      );

      db.prepare('UPDATE jobs SET applicants_count = applicants_count + 1 WHERE id = ?').run(job.id);
    });

    insertTx();

    const created = db.prepare('SELECT * FROM applications WHERE id = ?').get(id);

    return res.status(201).json({
      success: true,
      message: 'Application dispatched successfully!',
      application: formatApplication(created)
    });
  } catch (err) {
    console.error('[Submit Application Error]', err);
    return res.status(500).json({ success: false, message: 'Server error processing application.' });
  }
});

// POST /api/applications/batch (Candidate Only - Batch Apply from Job Basket)
router.post('/batch', verifyToken, requireRole(['seeker']), (req, res) => {
  try {
    const { cartItems = [], candidateData = {} } = req.body;

    if (!Array.isArray(cartItems) || cartItems.length === 0) {
      return res.status(400).json({ success: false, message: 'Job basket is empty. Please add jobs before checking out.' });
    }

    const userId = req.user.id;
    const candidateName = (candidateData.name && String(candidateData.name).trim()) || req.user.name;
    const candidateEmail = (candidateData.email && String(candidateData.email).trim()) || req.user.email;

    if (!candidateName || !EMAIL_REGEX.test(candidateEmail)) {
      return res.status(400).json({ success: false, message: 'Valid candidate name and email are required.' });
    }

    const createdApps = [];
    const skippedJobs = [];

    const batchTx = db.transaction(() => {
      const findJob = db.prepare('SELECT id, title, company FROM jobs WHERE id = ?');
      const checkExisting = db.prepare('SELECT id FROM applications WHERE user_id = ? AND job_id = ?');
      const insertApp = db.prepare(`
        INSERT INTO applications (
          id, job_id, job_title, company, user_id, candidate_name,
          candidate_email, phone, portfolio_url, resume_url, cover_note,
          status, match_score, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const incrementCount = db.prepare('UPDATE jobs SET applicants_count = applicants_count + 1 WHERE id = ?');

      cartItems.forEach((item, index) => {
        const targetJobId = item.jobId || item.id;
        if (!targetJobId) return;

        const dbJob = findJob.get(targetJobId);
        if (!dbJob) {
          skippedJobs.push(`${item.title || targetJobId} (vacancy unavailable)`);
          return;
        }

        const already = checkExisting.get(userId, targetJobId);
        if (already) {
          skippedJobs.push(dbJob.title);
          return;
        }

        const id = `app-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 7)}`;
        const now = new Date().toISOString();
        const matchScore = Math.floor(Math.random() * 15) + 85;
        const resolvedResume =
          item.customResume ||
          candidateData.resumeName ||
          candidateData.resumeUrl ||
          'Alex_Rivera_Resume_2026.pdf';

        insertApp.run(
          id,
          dbJob.id,
          dbJob.title,
          dbJob.company,
          userId,
          candidateName,
          candidateEmail.toLowerCase(),
          candidateData.phone || '',
          candidateData.portfolioUrl || '',
          resolvedResume,
          item.coverNote || candidateData.defaultCoverNote || 'Batch applied through CareerConnect Job Cart',
          'Applied',
          matchScore,
          now
        );

        incrementCount.run(dbJob.id);

        createdApps.push({
          id,
          jobId: dbJob.id,
          jobTitle: dbJob.title,
          company: dbJob.company,
          userId,
          candidateName,
          candidateEmail: candidateEmail.toLowerCase(),
          resumeUrl: resolvedResume,
          status: 'Applied',
          matchScore,
          appliedAt: now
        });
      });
    });

    batchTx();

    return res.status(createdApps.length > 0 ? 201 : 200).json({
      success: true,
      message: `Successfully submitted ${createdApps.length} application(s).${
        skippedJobs.length > 0 ? ` (${skippedJobs.length} position(s) were skipped because you already applied or they are unavailable).` : ''
      }`,
      applications: createdApps,
      skippedJobs
    });
  } catch (err) {
    console.error('[Batch Apply Error]', err);
    return res.status(500).json({ success: false, message: 'Server error processing batch applications.' });
  }
});

// PATCH /api/applications/:id/status (Recruiter Only - Status Transition)
router.patch('/:id/status', verifyToken, requireRole(['recruiter']), (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowed = ['Applied', 'Under Review', 'Reviewing', 'Interviewing', 'Offered', 'Rejected'];
    if (!status || !allowed.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid application status. Allowed: [${allowed.join(', ')}]`
      });
    }

    const app = db.prepare('SELECT id FROM applications WHERE id = ?').get(id);
    if (!app) {
      return res.status(404).json({ success: false, message: `Application #${id} not found.` });
    }

    db.prepare('UPDATE applications SET status = ? WHERE id = ?').run(status, id);
    const updated = db.prepare('SELECT * FROM applications WHERE id = ?').get(id);

    return res.json({
      success: true,
      message: `Status updated to ${status}.`,
      application: formatApplication(updated)
    });
  } catch (err) {
    console.error('[Update Application Status Error]', err);
    return res.status(500).json({ success: false, message: 'Server error updating status.' });
  }
});

export default router;
