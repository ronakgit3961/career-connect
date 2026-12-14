// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';

const BASE_URL = 'http://127.0.0.1:5001/api';

describe('Live Backend & SQLite Database Integration (Running Server on :5001)', () => {
  let isServerRunning = false;
  let seekerToken = null;
  let recruiterToken = null;
  let createdTestJobId = null;

  beforeAll(async () => {
    try {
      const res = await fetch(`${BASE_URL}/health`, { signal: AbortSignal.timeout(1500) });
      isServerRunning = res.ok;
    } catch {
      isServerRunning = false;
    }
  });

  it('1. Live GET /api/health: Returns 200 with real database row counts', async (ctx) => {
    if (!isServerRunning) {
      ctx.skip();
      return;
    }
    const res = await fetch(`${BASE_URL}/health`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('healthy');
    expect(data.service).toContain('CareerConnect Express REST API');
    expect(typeof data.database.users).toBe('number');
    expect(data.database.jobs).toBeGreaterThan(0);
  });

  it('2. Live POST /api/auth/login: Authenticates candidate & recruiter accounts', async (ctx) => {
    if (!isServerRunning) {
      ctx.skip();
      return;
    }

    const seekerRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alex.rivera@careerconnect.dev',
        password: 'password123'
      })
    });
    expect(seekerRes.status).toBe(200);
    const seekerData = await seekerRes.json();
    expect(seekerData.token).toBeDefined();
    expect(seekerData.user.password).toBeUndefined();
    seekerToken = seekerData.token;

    const recruiterRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sarah.jenkins@talentpartners.io',
        password: 'password123'
      })
    });
    expect(recruiterRes.status).toBe(200);
    const recruiterData = await recruiterRes.json();
    expect(recruiterData.token).toBeDefined();
    expect(recruiterData.user.role).toBe('recruiter');
    recruiterToken = recruiterData.token;
  });

  it('3. Live GET /api/auth/me: Verifies Bearer JWT and retrieves user profile', async (ctx) => {
    if (!isServerRunning || !seekerToken) {
      ctx.skip();
      return;
    }

    const res = await fetch(`${BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${seekerToken}` }
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.user.name).toBe('Alex Rivera');
    expect(data.user.role).toBe('seeker');
  });

  it('4. Live GET /api/jobs & GET /api/jobs/:id: Reads jobs from SQLite', async (ctx) => {
    if (!isServerRunning) {
      ctx.skip();
      return;
    }
    const listRes = await fetch(`${BASE_URL}/jobs?limit=5&category=Engineering`);
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(listData.jobs.length).toBeGreaterThan(0);

    const detailRes = await fetch(`${BASE_URL}/jobs/job-1`);
    expect(detailRes.status).toBe(200);
    const detailData = await detailRes.json();
    expect(detailData.job.id).toBe('job-1');
  });

  it('5. Live RBAC & CRUD: Candidate blocked (403) from posting; Recruiter creates, updates, and deletes vacancy', async (ctx) => {
    if (!isServerRunning || !seekerToken || !recruiterToken) {
      ctx.skip();
      return;
    }

    const newJobPayload = {
      title: `E2E Live Architect Vacancy ${Date.now()}`,
      company: 'Test Integration Corp',
      location: 'San Francisco, CA',
      category: 'Engineering',
      type: 'Full-time',
      workplaceType: 'Remote',
      experienceLevel: 'Senior',
      minSalary: 160000,
      maxSalary: 210000,
      description: 'Live test vacancy created via unmocked integration test suite.',
      skills: ['TypeScript', 'Node.js']
    };

    const forbiddenRes = await fetch(`${BASE_URL}/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${seekerToken}`
      },
      body: JSON.stringify(newJobPayload)
    });
    expect(forbiddenRes.status).toBe(403);

    const createRes = await fetch(`${BASE_URL}/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterToken}`
      },
      body: JSON.stringify(newJobPayload)
    });
    expect(createRes.status).toBe(201);
    const createData = await createRes.json();
    createdTestJobId = createData.job.id;

    const updateRes = await fetch(`${BASE_URL}/jobs/${createdTestJobId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterToken}`
      },
      body: JSON.stringify({ title: `Updated Architect ${Date.now()}`, maxSalary: 235000 })
    });
    expect(updateRes.status).toBe(200);

    const delRes = await fetch(`${BASE_URL}/jobs/${createdTestJobId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${recruiterToken}` }
    });
    expect(delRes.status).toBe(200);
  });
});
