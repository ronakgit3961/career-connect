import express from 'express';
import { db } from '../db.js';

const router = express.Router();

// GET /api/portfolio/skills
router.get('/skills', (req, res) => {
  try {
    const skills = db
      .prepare('SELECT name, level, category, endorsements FROM skill_endorsements ORDER BY level DESC, name ASC')
      .all();

    return res.json({
      success: true,
      skills
    });
  } catch (err) {
    console.error('[Get Portfolio Skills Error]', err);
    return res.status(500).json({ success: false, message: 'Server error retrieving portfolio skills.' });
  }
});

// POST /api/portfolio/skills/:name/endorse
router.post('/skills/:name/endorse', (req, res) => {
  try {
    const skillName = decodeURIComponent(req.params.name || '').trim();
    if (!skillName) {
      return res.status(400).json({ success: false, message: 'Skill name is required.' });
    }

    const existing = db.prepare('SELECT * FROM skill_endorsements WHERE name = ?').get(skillName);
    if (!existing) {
      return res.status(404).json({ success: false, message: `Skill "${skillName}" not found.` });
    }

    db.prepare('UPDATE skill_endorsements SET endorsements = endorsements + 1 WHERE name = ?').run(skillName);
    const updated = db
      .prepare('SELECT name, level, category, endorsements FROM skill_endorsements WHERE name = ?')
      .get(skillName);

    return res.json({
      success: true,
      message: `Endorsed ${skillName}.`,
      skill: updated
    });
  } catch (err) {
    console.error('[Endorse Skill Error]', err);
    return res.status(500).json({ success: false, message: 'Server error saving skill endorsement.' });
  }
});

export default router;
