# CareerConnect | Full-Stack React Job Portal & Talent Ecosystem

**CareerConnect** is an end-to-end full-stack job portal built for **Front End Engineering-II (25CSE0203)** using **React 18, Vite, Tailwind CSS, React Router v6, Context API, Redux Toolkit, Node.js, Express, and SQLite (`better-sqlite3`)**.

Candidates can search, filter, sort, bookmark, and batch-apply to jobs, as well as showcase a multi-tab interactive portfolio. Recruiters can authenticate with role-based JWT access control, post/edit/delete vacancies, transition candidate application pipeline stages, and review incoming portfolio inquiries.

---

## Architecture Overview

```mermaid
flowchart TD
    subgraph Frontend ["Frontend SPA (React 18 + Vite - Port 3000)"]
        Router["React Router v6 + React.lazy / Suspense"]
        CTX["Context API (AuthContext, ThemeContext, NotificationContext)"]
        RTK["Redux Toolkit (jobsSlice, applicationsSlice, cartSlice, asyncStateSlice)"]
        APIClient["REST Client (src/services/api.js)"]
    end

    subgraph Backend ["Express REST API (Node.js - Port 5001)"]
        Proxy["Vite Dev Proxy (/api -> :5001) / Prod Static dist/"]
        AuthMW["JWT & RBAC Middleware (verifyToken, requireRole)"]
        Routes["/api/auth, /api/jobs, /api/applications, /api/saved-jobs, /api/contact, /api/portfolio"]
        Sync["External Job Sync (Arbeitnow & Remotive)"]
    end

    subgraph Database ["SQLite (better-sqlite3, WAL Mode)"]
        DB[("server/data/careerconnect.db")]
        Tables["users, jobs, applications, saved_jobs, contact_inquiries, skill_endorsements"]
    end

    Router --> CTX
    Router --> RTK
    CTX --> APIClient
    RTK --> APIClient
    APIClient --> Proxy
    Proxy --> Routes
    Routes --> AuthMW
    AuthMW --> DB
    Sync --> DB
```

---

## Project Structure

```text
.
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── vercel.json                        # SPA rewrite config for static hosting
├── .env.example                       # Safe environment variable template
├── docs/
│   └── PRESENTATION_AND_VIVA_GUIDE.md # Viva preparation & live demo script
├── server/
│   ├── index.js                       # Express app, CORS, health, API routes, prod static SPA
│   ├── db.js                          # SQLite schema & default seed initializer
│   ├── seed.js                        # Reproducible seed / --reset CLI script
│   ├── externalJobs.js                # Arbeitnow & Remotive live job board ingestion
│   ├── middleware/auth.js             # JWT sign/verify & requireRole RBAC guards
│   ├── routes/                        # auth.js, jobs.js, applications.js, savedJobs.js, contact.js, portfolio.js
│   └── __tests__/                     # Isolated Express + SQLite HTTP integration tests
└── src/
    ├── App.jsx                        # Routes, lazy loading, Suspense, auth/data hydration
    ├── main.jsx                       # Store, Context Providers, BrowserRouter
    ├── context/                       # AuthContext, ThemeContext, NotificationContext, ToastContext
    ├── store/                         # Redux store + jobs, applications, cart, asyncState slices
    ├── hooks/                         # useForm, useDebounce
    ├── services/                      # api.js, mockApi.js, mockData.js
    ├── pages/                         # HomePage, JobsPage, JobDetailPage, CartPage, DashboardPage, PostJobPage, NotFoundPage
    └── components/                    # common/, auth/, jobs/, portfolio/, __tests__/
```

---

## Installation & Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the project root:
```bash
cp .env.example .env
```

Default `.env.example` variables:
```env
PORT=5001
NODE_ENV=development
JWT_SECRET=replace_with_a_secure_random_jwt_secret_key
DB_PATH=./server/data/careerconnect.db
EXTERNAL_JOBS_API=https://www.arbeitnow.com/api/job-board-api
REMOTIVE_API=https://remotive.com/api/remote-jobs
VITE_API_URL=/api
```

### 3. Seed Clean Demo Data (Optional)
```bash
# Seed missing defaults without overwriting existing records:
npm run seed

# Reset database to clean deterministic demo state (after backing up if needed):
npm run seed:reset
```

### 4. Start Backend & Frontend (Development)
Run in two terminals from the project root:
```bash
# Terminal 1 — Express REST API & SQLite (:5001)
npm run server

# Terminal 2 — Vite React SPA (:3000, proxies /api to :5001)
npm run dev
```
Open `http://localhost:3000`.

### 5. Pre-Seeded Demo Accounts
- **Candidate (`seeker`)**: `alex.rivera@careerconnect.dev` / `password123`
- **Recruiter (`recruiter`)**: `sarah.jenkins@talentpartners.io` / `password123`

---

## REST API Reference

| Area | Method & Endpoint | Access | Description |
|---|---|---|---|
| **Health** | `GET /api/health` | Public | Server status and SQLite table row counts |
| **Auth** | `POST /api/auth/register` | Public | Register candidate or recruiter (bcrypt hash + JWT) |
| **Auth** | `POST /api/auth/login` | Public | Authenticate credentials and issue JWT |
| **Auth** | `GET /api/auth/me` | Authenticated | Verify Bearer JWT and return sanitized user profile |
| **Jobs** | `GET /api/jobs` | Public | Search, filter, sort, and paginate job listings |
| **Jobs** | `GET /api/jobs/:id` | Public | Fetch full vacancy details by ID |
| **Jobs** | `POST /api/jobs` | Recruiter | Create a new job vacancy (validated salary bounds) |
| **Jobs** | `PUT /api/jobs/:id` | Recruiter | Update an existing job vacancy |
| **Jobs** | `DELETE /api/jobs/:id` | Recruiter | Atomically delete vacancy, saved bookmarks, and related apps |
| **Jobs** | `POST /api/jobs/sync` | Public | Sync external jobs from Arbeitnow and Remotive APIs |
| **Applications** | `GET /api/applications` | Authenticated | Seekers get own applications; recruiters get full pool |
| **Applications** | `POST /api/applications` | Candidate | Submit single application (`409` on duplicate) |
| **Applications** | `POST /api/applications/batch` | Candidate | Batch-apply from Job Basket in an atomic SQLite transaction |
| **Applications** | `PATCH /api/applications/:id/status` | Recruiter | Transition application stage (`Applied`, `Under Review`, `Interviewing`, `Offered`, `Rejected`) |
| **Saved Jobs** | `GET /api/saved-jobs` | Candidate | Fetch bookmarked job IDs for authenticated seeker |
| **Saved Jobs** | `POST /api/saved-jobs/:jobId` | Candidate | Bookmark a job |
| **Saved Jobs** | `DELETE /api/saved-jobs/:jobId` | Candidate | Remove a job bookmark |
| **Portfolio** | `GET /api/portfolio/skills` | Public | Fetch portfolio skills & SQLite endorsement counts |
| **Portfolio** | `POST /api/portfolio/skills/:name/endorse` | Public | Increment & persist a skill endorsement |
| **Contact** | `POST /api/contact` | Public | Submit direct recruiter inquiry to portfolio |
| **Contact** | `GET /api/contact` | Recruiter | View incoming portfolio contact inquiries in Dashboard |

---

## Database Schema (SQLite)

- `users`: `id`, `name`, `email` (UNIQUE), `password` (bcrypt), `role` (`seeker` | `recruiter`), `title`, `company`, `avatar`, `resume_name`, `created_at`
- `jobs`: `id`, `title`, `company`, `logo`, `category`, `location`, `type`, `workplace_type`, `experience_level`, `min_salary`, `max_salary`, `description`, `responsibilities` (JSON), `requirements` (JSON), `skills` (JSON), `perks` (JSON), `featured`, `urgent`, `applicants_count`, `posted_by`, `source`, `external_url`, `created_at`
- `applications`: `id`, `job_id`, `job_title`, `company`, `user_id`, `candidate_name`, `candidate_email`, `phone`, `portfolio_url`, `resume_url`, `cover_note`, `status`, `match_score`, `created_at`, `UNIQUE(user_id, job_id)`
- `saved_jobs`: `id`, `user_id`, `job_id`, `created_at`, `UNIQUE(user_id, job_id)`
- `contact_inquiries`: `id`, `recruiter_name`, `work_email`, `company_name`, `role_offered`, `job_type`, `estimated_salary`, `message`, `created_at`
- `skill_endorsements`: `name` (PK), `level`, `category`, `endorsements`

---

## Testing & Production Build

### Run Automated Test Suite
```bash
npm test
```
Includes:
- **Unit tests**: `useForm`, `useDebounce`, `notificationReducer`, `jobsSlice` (`createSelector`), `cartSlice`, `api.js`
- **Backend integration tests**: `server/__tests__/backendIntegration.test.js` (isolated temporary SQLite DB) and `src/services/__tests__/liveApiIntegration.test.js` (live `:5001` HTTP check)
- **React Testing Library UI tests**: Auth & RBAC (`AuthWorkflow.test.jsx`), Jobs/Applications/Forms (`JobsAndApplications.test.jsx`), Cart & Portfolio Contact (`CartAndPortfolio.test.jsx`), Portfolio sub-routes/NotFound/Inquiries (`PortfolioAndNotFound.test.jsx`), Navbar/Modal/Theme/Notifications/ConnectionBanner (`UiAndNavigation.test.jsx`)

### Build & Run Production Bundle
```bash
npm run build
npm start
```
In production (`NODE_ENV=production`), `server/index.js` serves the compiled `dist/` bundle and falls back all non-`/api` `GET` routes to `dist/index.html` so direct URL navigation (e.g. `/jobs`, `/portfolio/projects`, `/dashboard`) works seamlessly. Set `CORS_ORIGIN` and a strong `JWT_SECRET` in production environments.

---

## Viva & Presentation Preparation
See [`docs/PRESENTATION_AND_VIVA_GUIDE.md`](file:///Users/ronak/Documents/project/docs/PRESENTATION_AND_VIVA_GUIDE.md) for the complete live demonstration script, architecture walkthrough, exact source-file traces, and potential viva questions & answers.
