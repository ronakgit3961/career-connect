// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

describe('Isolated Express + SQLite Backend Integration Suite', () => {
  const tempDbPath = path.join(
    os.tmpdir(),
    `careerconnect-test-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.db`
  );

  let server;
  let baseUrl;
  let dbInstance;
  let seekerToken;
  let recruiterToken;
  let createdJobId;
  let createdAppId;

  beforeAll(async () => {
    process.env.DB_PATH = tempDbPath;
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'isolated_test_secret_key';

    const [{ default: app }, { db }] = await Promise.all([
      import('../../server/index.js'),
      import('../../server/db.js')
    ]);
    dbInstance = db;

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (dbInstance) {
      dbInstance.close();
    }
    for (const suffix of ['', '-wal', '-shm']) {
      const target = `${tempDbPath}${suffix}`;
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }
  });

  it('GET /api/health returns healthy status and seeded counts', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('healthy');
    expect(data.database.users).toBeGreaterThanOrEqual(2);
    expect(data.database.jobs).toBeGreaterThanOrEqual(6);
  });

  it('POST /api/auth/register creates a new candidate, hashes password, and rejects duplicate email', async () => {
    const uniqueEmail = `candidate.${Date.now()}@example.com`;
    const res = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Jordan Lee',
        email: uniqueEmail,
        password: 'securePassword123',
        role: 'seeker'
      })
    });
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.token).toBeDefined();
    expect(data.user.email).toBe(uniqueEmail);
    expect(data.user.password).toBeUndefined();

    // Duplicate email must fail with 409
    const dupRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Jordan Duplicate',
        email: uniqueEmail,
        password: 'securePassword123'
      })
    });
    expect(dupRes.status).toBe(409);
  });

  it('POST /api/auth/login rejects invalid credentials and authenticates seeded accounts', async () => {
    const badRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex.rivera@careerconnect.dev', password: 'wrongpassword' })
    });
    expect(badRes.status).toBe(401);

    const seekerRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex.rivera@careerconnect.dev', password: 'password123' })
    });
    expect(seekerRes.status).toBe(200);
    seekerToken = (await seekerRes.json()).token;

    const recruiterRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sarah.jenkins@talentpartners.io', password: 'password123' })
    });
    expect(recruiterRes.status).toBe(200);
    recruiterToken = (await recruiterRes.json()).token;
  });

  it('GET /api/auth/me requires valid Bearer token', async () => {
    const unauthRes = await fetch(`${baseUrl}/auth/me`);
    expect(unauthRes.status).toBe(401);

    const authRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${seekerToken}` }
    });
    expect(authRes.status).toBe(200);
    const data = await authRes.json();
    expect(data.user.email).toBe('alex.rivera@careerconnect.dev');
  });

  it('Enforces RBAC on job creation, validates salary range, and supports full recruiter CRUD', async () => {
    // Candidate cannot create job
    const seekerAttempt = await fetch(`${baseUrl}/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${seekerToken}`
      },
      body: JSON.stringify({
        title: 'Unauthorized Job',
        company: 'Acme',
        location: 'Remote',
        description: 'This request must be rejected with 403 Forbidden.'
      })
    });
    expect(seekerAttempt.status).toBe(403);

    // Invalid salary range rejected with 400
    const badSalaryRes = await fetch(`${baseUrl}/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterToken}`
      },
      body: JSON.stringify({
        title: 'Invalid Salary Role',
        company: 'Acme Corp',
        location: 'Remote',
        minSalary: 200000,
        maxSalary: 100000,
        description: 'Testing server-side validation for minSalary <= maxSalary.'
      })
    });
    expect(badSalaryRes.status).toBe(400);

    // Recruiter creates valid job
    const createRes = await fetch(`${baseUrl}/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterToken}`
      },
      body: JSON.stringify({
        title: 'Isolated Test Frontend Engineer',
        company: 'TestWave Labs',
        location: 'Remote',
        category: 'Engineering',
        minSalary: 110000,
        maxSalary: 155000,
        description: 'Build reliable React interfaces backed by REST APIs and automated tests.',
        skills: ['React', 'Vitest']
      })
    });
    expect(createRes.status).toBe(201);
    const createData = await createRes.json();
    createdJobId = createData.job.id;

    // Update job
    const updateRes = await fetch(`${baseUrl}/jobs/${createdJobId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterToken}`
      },
      body: JSON.stringify({ title: 'Senior Test Frontend Engineer', maxSalary: 165000 })
    });
    expect(updateRes.status).toBe(200);
    const updateData = await updateRes.json();
    expect(updateData.job.title).toBe('Senior Test Frontend Engineer');
  });

  it('Handles candidate applications, duplicate 409 guard, batch apply, and recruiter status updates', async () => {
    // Recruiter cannot submit candidate application
    const recruiterApply = await fetch(`${baseUrl}/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterToken}`
      },
      body: JSON.stringify({ jobId: createdJobId })
    });
    expect(recruiterApply.status).toBe(403);

    // Candidate applies once -> 201
    const applyRes = await fetch(`${baseUrl}/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${seekerToken}`
      },
      body: JSON.stringify({
        jobId: createdJobId,
        candidateName: 'Alex Rivera',
        candidateEmail: 'alex.rivera@careerconnect.dev',
        phone: '+1 555-019-2834',
        portfolioUrl: 'https://alexrivera.dev',
        coverNote: 'Excited to contribute to TestWave Labs engineering team.'
      })
    });
    expect(applyRes.status).toBe(201);
    const applyData = await applyRes.json();
    createdAppId = applyData.application.id;

    // Duplicate apply -> 409
    const dupApply = await fetch(`${baseUrl}/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${seekerToken}`
      },
      body: JSON.stringify({
        jobId: createdJobId,
        candidateName: 'Alex Rivera',
        candidateEmail: 'alex.rivera@careerconnect.dev'
      })
    });
    expect(dupApply.status).toBe(409);

    // Candidate cannot update application status -> 403
    const seekerPatch = await fetch(`${baseUrl}/applications/${createdAppId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${seekerToken}`
      },
      body: JSON.stringify({ status: 'Offered' })
    });
    expect(seekerPatch.status).toBe(403);

    // Recruiter updates application status -> 200
    const recruiterPatch = await fetch(`${baseUrl}/applications/${createdAppId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterToken}`
      },
      body: JSON.stringify({ status: 'Interviewing' })
    });
    expect(recruiterPatch.status).toBe(200);
    const patchData = await recruiterPatch.json();
    expect(patchData.application.status).toBe('Interviewing');

    // Batch apply handles new + skipped duplicates atomically
    const batchRes = await fetch(`${baseUrl}/applications/batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${seekerToken}`
      },
      body: JSON.stringify({
        cartItems: [
          { jobId: createdJobId, title: 'Senior Test Frontend Engineer', company: 'TestWave Labs' },
          { jobId: 'job-4', title: 'Senior DevOps & Kubernetes Engineer', company: 'CloudMatrix Technologies' }
        ],
        candidateData: {
          name: 'Alex Rivera',
          email: 'alex.rivera@careerconnect.dev',
          resumeName: 'Alex_Rivera_Resume_2026.pdf'
        }
      })
    });
    expect(batchRes.status).toBe(201);
    const batchData = await batchRes.json();
    expect(batchData.applications).toHaveLength(1);
    expect(batchData.skippedJobs).toContain('Senior Test Frontend Engineer');
  });

  it('Persists saved jobs and contact inquiries and allows recruiter job deletion', async () => {
    const saveRes = await fetch(`${baseUrl}/saved-jobs/${createdJobId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${seekerToken}` }
    });
    expect(saveRes.status).toBe(200);
    expect((await saveRes.json()).savedJobIds).toContain(createdJobId);

    const unsaveRes = await fetch(`${baseUrl}/saved-jobs/${createdJobId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${seekerToken}` }
    });
    expect(unsaveRes.status).toBe(200);
    expect((await unsaveRes.json()).savedJobIds).not.toContain(createdJobId);

    const contactRes = await fetch(`${baseUrl}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recruiterName: 'Test Recruiter',
        workEmail: 'recruiter@company.com',
        companyName: 'Company Inc',
        roleOffered: 'Staff Engineer',
        message: 'We would love to schedule a technical architecture chat with you.'
      })
    });
    expect(contactRes.status).toBe(201);

    // Candidate cannot read portfolio inquiries; recruiter can
    const seekerContactGet = await fetch(`${baseUrl}/contact`, {
      headers: { Authorization: `Bearer ${seekerToken}` }
    });
    expect(seekerContactGet.status).toBe(403);

    const recruiterContactGet = await fetch(`${baseUrl}/contact`, {
      headers: { Authorization: `Bearer ${recruiterToken}` }
    });
    expect(recruiterContactGet.status).toBe(200);
    const contactData = await recruiterContactGet.json();
    expect(contactData.inquiries.length).toBeGreaterThanOrEqual(1);

    // Portfolio skill endorsements persist in SQLite
    const skillsRes = await fetch(`${baseUrl}/portfolio/skills`);
    expect(skillsRes.status).toBe(200);
    const skillsData = await skillsRes.json();
    expect(skillsData.skills.length).toBeGreaterThan(0);
    const firstSkill = skillsData.skills[0];

    const endorseRes = await fetch(
      `${baseUrl}/portfolio/skills/${encodeURIComponent(firstSkill.name)}/endorse`,
      { method: 'POST' }
    );
    expect(endorseRes.status).toBe(200);
    const endorseData = await endorseRes.json();
    expect(endorseData.skill.endorsements).toBe(firstSkill.endorsements + 1);

    const delRes = await fetch(`${baseUrl}/jobs/${createdJobId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${recruiterToken}` }
    });
    expect(delRes.status).toBe(200);

    const verifyMissing = await fetch(`${baseUrl}/jobs/${createdJobId}`);
    expect(verifyMissing.status).toBe(404);
  });
});
