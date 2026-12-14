import { db, initDatabase } from './db.js';
import { syncExternalJobs } from './externalJobs.js';

const shouldReset = process.argv.includes('--reset');

async function runSeed() {
  // Ensure schema tables exist before attempting reset or seeding
  initDatabase();

  if (shouldReset) {
    console.log('[Seed] Resetting database tables to clean reproducible demo state...');
    const clearTx = db.transaction(() => {
      db.prepare('DELETE FROM applications').run();
      db.prepare('DELETE FROM saved_jobs').run();
      db.prepare('DELETE FROM contact_inquiries').run();
      db.prepare('DELETE FROM skill_endorsements').run();
      db.prepare('DELETE FROM jobs').run();
      db.prepare('DELETE FROM users').run();
    });
    clearTx();
    initDatabase();
  }

  try {
    const syncRes = await syncExternalJobs();
    console.log(`[Seed] Synced ${syncRes.totalSynced} external jobs.`);
  } catch (err) {
    console.warn('[Seed] External sync skipped/offline:', err.message);
  }

  const counts = {
    users: db.prepare('SELECT COUNT(*) as c FROM users').get().c,
    jobs: db.prepare('SELECT COUNT(*) as c FROM jobs').get().c,
    applications: db.prepare('SELECT COUNT(*) as c FROM applications').get().c,
    savedJobs: db.prepare('SELECT COUNT(*) as c FROM saved_jobs').get().c,
    inquiries: db.prepare('SELECT COUNT(*) as c FROM contact_inquiries').get().c,
    skills: db.prepare('SELECT COUNT(*) as c FROM skill_endorsements').get().c
  };

  console.log('[Seed] Completed. Current database counts:', counts);
  db.close();
}

runSeed();
