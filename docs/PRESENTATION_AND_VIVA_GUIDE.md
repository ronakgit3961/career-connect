# CareerConnect — Project Presentation & Technical Viva Guide

**Course:** Front End Engineering-II (25CSE0203) — Project Evaluation-III

---

## Part 1: Project Presentation Guide (5 Marks)

### 1. Problem Statement
Job seekers often juggle disconnected job boards, repetitive single-role application forms, and static PDF resumes, while recruiters struggle to track candidate pipeline statuses and manage postings in one unified interface.

### 2. Project Objectives
- Build a responsive, accessible **Single-Page Application (SPA)** with React 18, Vite, and Tailwind CSS.
- Separate cross-cutting session/UI state (**Context API**) from relational domain/async state (**Redux Toolkit**).
- Connect the frontend to a persistent **Express + SQLite REST API** with JWT authentication, bcrypt password hashing, role-based access control (RBAC), and live external job feed synchronization.
- Demonstrate resilience via explicit loading skeletons, empty states, connection-loss detection, and retry mechanisms—never faking success when the backend is unavailable.

### 3. Target Users
- **Candidates (`seeker`)**: Search/filter roles, bookmark jobs, queue multiple jobs into an Application Basket for atomic batch checkout, track application statuses, and showcase a multi-tab portfolio.
- **Recruiters (`recruiter`)**: Publish, edit, and delete vacancies via a 4-step wizard, transition applicant hiring statuses, and review incoming portfolio contact inquiries.

### 4. Technology Stack
- **Frontend**: React 18, Vite 6, Tailwind CSS 3, React Router v6, Redux Toolkit, React Context + `useReducer`, Lucide React.
- **Backend & DB**: Node.js, Express 5, SQLite (`better-sqlite3` in WAL mode), `bcryptjs`, `jsonwebtoken`, `cors`, `dotenv`.
- **Testing**: Vitest 5, React Testing Library, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`.

### 5. Live Demonstration Sequence (5–7 Minutes)
1. **Home Page & Responsive Design (`http://localhost:3000`)**:
   - Show the Hero search bar, real-time vacancy/company stats, Browse by Discipline grid, and Featured Opportunities.
   - Toggle **Dark / Light Mode** in the Navbar and open the **Notification Center** (mark read / clear).
2. **Candidate Registration & Job Discovery**:
   - Click **Register**, create a new Candidate account (or use **Alex (Candidate)** quick-fill), and show the JWT-backed Account menu.
   - Open **Explore Jobs** (`/jobs`), type a search query (debounced via `useDebounce`), apply category/workplace/salary filters, switch sorting, and show URL query parameters staying synchronized (`?search=...&category=...`).
3. **Job Details, Bookmarks & Application Basket**:
   - Open a job (`/jobs/:id`), bookmark it, add it (and another job) to the **Job Basket**, and view **Related Opportunities**.
   - Open **Job Basket** (`/cart`), customize a per-company cover note, and click **Checkout & Apply to All** -> show the submission receipt and confetti.
   - **Refresh the browser** and open **Dashboard** (`/dashboard`) -> prove applications and bookmarks persist in SQLite.
4. **Candidate Portfolio (Nested Sub-Routing)**:
   - Open **Candidate Portfolio** (`/portfolio`) and click through **Overview**, **Featured Projects** (open Architecture modal), **Experience**, **Skills** (click **Endorse** and refresh to show SQLite persistence), **ATS Resume View**, and **Hire / Inquire** (submit a recruiter inquiry).
5. **RBAC & Recruiter Workflow**:
   - Try visiting `/post-job` as a Candidate -> show `ProtectedRoute` blocking access (`Recruiter Access Required`).
   - Switch to **Sarah (Recruiter)** via Account menu, open `/post-job`, step through the 4-step wizard (showing inline validation & live preview), and publish a vacancy.
   - Open **Dashboard** (`/dashboard`):
     - Change a candidate's status dropdown (e.g., `Applied` -> `Interviewing`) showing optimistic UI update + DB persistence.
     - Open **Manage Posted Vacancies** to edit/delete a job.
     - Open **Portfolio Inquiries** to view the inquiry just submitted from the Candidate Portfolio.
6. **Failure & Recovery Workflow**:
   - Stop the backend server (`Ctrl+C`), click **Explore Jobs** or refresh -> show `ConnectionBanner` ("Backend Disconnected") and `ErrorBanner` with **Retry Request**.
   - Restart `npm run server` and click **Retry Connection** -> show instant recovery without page reload.

### 6. Future Scope
- Resume file storage (S3/cloud object storage) and full-text resume parsing.
- Real-time WebSocket notifications when recruiters change application status.
- Multi-candidate portfolio customization backed by user profiles in SQLite.

---

## Part 2: Individual Technical Viva Guide (5 Marks)

Use this reference to explain every concept with the **exact file path** and **real execution flow**.

### 1. How React Renders & Component Architecture
- **Entry & Providers**: [`src/main.jsx`](file:///Users/ronak/Documents/project/src/main.jsx) mounts `<App />` inside `<Provider store={store}>`, `<ThemeProvider>`, `<AuthProvider>`, `<ToastProvider>`, and `<BrowserRouter>`.
- **Shell & Composition**: [`src/App.jsx`](file:///Users/ronak/Documents/project/src/App.jsx) renders persistent shell components (`Navbar`, `ConnectionBanner`, `Breadcrumbs`, `Footer`, `ToastContainer`) around `<Suspense>` + `<Routes>`.
- **Reusable Form Primitives**: `src/components/common/form/` (`FormField.jsx`, `TextInput.jsx`, `SelectInput.jsx`, `TextareaInput.jsx`, `RangeSlider.jsx`, `BadgeSelector.jsx`, `Checkbox.jsx`, `FileUpload.jsx`) share uniform label, required asterisk, and `aria-describedby` error rendering.

### 2. React Hooks (Real Usage & Examples)
- **`useState`**: Local UI state such as `viewMode`, `activeModalJob`, `syncing` in [`JobsPage.jsx`](file:///Users/ronak/Documents/project/src/pages/JobsPage.jsx), and `isOpen` in [`NotificationCenter.jsx`](file:///Users/ronak/Documents/project/src/components/common/NotificationCenter.jsx).
- **`useEffect`**: Lifecycle synchronization—e.g., [`App.jsx`](file:///Users/ronak/Documents/project/src/App.jsx) dispatches `fetchJobs()` on mount and syncs `fetchApplications()` whenever `token`/`user?.id` changes; [`Modal.jsx`](file:///Users/ronak/Documents/project/src/components/common/Modal.jsx) binds/cleans up the `Escape` key listener and `document.body.style.overflow`.
- **`useContext`**: Custom consumer hooks (`useAuth`, `useTheme`, `useNotifications` / `useToast`) read memoized Context values cleanly.
- **`useReducer`**: [`src/context/NotificationContext.jsx`](file:///Users/ronak/Documents/project/src/context/NotificationContext.jsx) uses pure `notificationReducer(state, action)` for `ADD_TOAST`, `REMOVE_TOAST`, `ADD_NOTIFICATION`, `MARK_AS_READ`, `MARK_ALL_READ`, `REMOVE_NOTIFICATION`, and `CLEAR_ALL_NOTIFICATIONS`.
- **`useMemo` & `useCallback`**: All Context Providers memoize their value objects with `useMemo` and action functions with `useCallback` to prevent unnecessary consumer re-renders; [`JobDetailPage.jsx`](file:///Users/ronak/Documents/project/src/pages/JobDetailPage.jsx) memoizes `relatedJobs` with `useMemo`.
- **`useRef`**: Mutable references that survive renders without triggering re-renders—`isInitialMount` in [`JobsPage.jsx`](file:///Users/ronak/Documents/project/src/pages/JobsPage.jsx), `dropdownRef` in [`Navbar.jsx`](file:///Users/ronak/Documents/project/src/components/common/Navbar.jsx), `containerRef` in [`NotificationCenter.jsx`](file:///Users/ronak/Documents/project/src/components/common/NotificationCenter.jsx), and `fileInputRef` in [`FileUpload.jsx`](file:///Users/ronak/Documents/project/src/components/common/form/FileUpload.jsx).
- **Custom Hooks**:
  - [`src/hooks/useForm.js`](file:///Users/ronak/Documents/project/src/hooks/useForm.js): Manages form `values`, `errors`, `touched`, `dirty`, `isSubmitting`, and `validateFieldRule`. Used in `ApplyModal`, `PostJobPage`, and `PortfolioContact`.
  - [`src/hooks/useDebounce.js`](file:///Users/ronak/Documents/project/src/hooks/useDebounce.js): Delays search filter updates by `200ms` inside [`JobFilters.jsx`](file:///Users/ronak/Documents/project/src/components/jobs/JobFilters.jsx) so typing does not thrash URL query params or filtering on every keystroke.

### 3. Context API vs Redux Toolkit (Separation of Concerns)
- **Context API**: Low-frequency, cross-cutting UI & session state (`AuthContext` for JWT/user/saved jobs, `ThemeContext` for dark/light class + `localStorage`, `NotificationContext` for toasts & alerts).
- **Redux Toolkit**: High-frequency relational domain state & async server workflows in [`src/store/index.js`](file:///Users/ronak/Documents/project/src/store/index.js):
  - `jobsSlice.js`: `fetchJobs`, `createJob`, `updateJob`, `deleteJob` thunks + `createSelector` (`selectFilteredJobs`) for memoized filtering/sorting.
  - `applicationsSlice.js`: `fetchApplications`, `submitApplication`, `batchApplyFromCart`, and `updateApplicationStatus` (with **optimistic UI update** in `.pending` and **automatic rollback** in `.rejected`).
  - `cartSlice.js`: Job basket queue persisted in `localStorage`.
  - `asyncStateSlice.js`: Tracks global backend `connectionStatus` (`idle` | `connected` | `disconnected`) and `lastError` for [`ConnectionBanner.jsx`](file:///Users/ronak/Documents/project/src/components/common/ConnectionBanner.jsx).

### 4. React Router, Lazy Loading & Protected Routes
- **Lazy Loading & Suspense**: [`App.jsx`](file:///Users/ronak/Documents/project/src/App.jsx) loads page components via `lazy(() => import(...))` wrapped in `<Suspense fallback={<RouteLoadingFallback />}>`, splitting route chunks in Vite's `dist/` output.
- **Nested & Dynamic Routes**: `/portfolio` renders `PortfolioLayout` with `<Outlet />` for 6 child tabs; `/jobs/:id` and `/edit-job/:id` use `useParams()`.
- **Protected Routes**: [`ProtectedRoute.jsx`](file:///Users/ronak/Documents/project/src/components/common/ProtectedRoute.jsx) checks both `isAuthenticated` and `allowedRoles.includes(role)`, blocking candidates or guests from `/post-job` and `/edit-job/:id`.
- **404 & Production SPA Fallback**: `path="*"` renders `NotFoundPage.jsx`; in production (`NODE_ENV=production`), [`server/index.js`](file:///Users/ronak/Documents/project/server/index.js) serves `dist/` and falls back non-`/api` routes to `dist/index.html`.

### 5. REST API, `async/await`, Express, SQLite & JWT Security
- **API Client ([`src/services/api.js`](file:///Users/ronak/Documents/project/src/services/api.js))**: Uses `async/await` with `fetch`, injects `Authorization: Bearer <token>`, distinguishes network failures (`isNetworkError`) from invalid JSON (`isInvalidResponse`) and HTTP 4xx/5xx responses.
- **Backend ([`server/index.js`](file:///Users/ronak/Documents/project/server/index.js) & [`server/db.js`](file:///Users/ronak/Documents/project/server/db.js))**: Express 5 REST router backed by `better-sqlite3` with prepared statements (preventing SQL injection), `db.transaction(...)` for atomic writes (e.g., batch apply, job deletion, application + `applicants_count` increment), and `UNIQUE(user_id, job_id)` returning `409 Conflict` on duplicate applications.
- **JWT & RBAC ([`server/middleware/auth.js`](file:///Users/ronak/Documents/project/server/middleware/auth.js))**: `bcrypt.hashSync(..., 10)` hashes passwords in `auth.js`; `verifyToken` verifies JWT signature; `requireRole(['recruiter'])` and `requireRole(['seeker'])` enforce server-side authorization.

### 6. Sample Viva Questions & Answers
1. **Why do you use both Context API and Redux Toolkit?**
   *Answer*: Context API handles low-frequency global concerns (theme, auth session, toast notifications), whereas Redux Toolkit manages structured relational collections (`jobs`, `applications`, `cart`), async thunks with pending/fulfilled/rejected lifecycles, optimistic rollback, and memoized `createSelector` filtering without re-rendering unrelated trees.
2. **How does duplicate application prevention work on both frontend and backend?**
   *Answer*: On the frontend, `JobCard` and `JobDetailPage` check `applications.some(a => a.jobId === job.id)` to show an "Applied" state. On the backend (`server/routes/applications.js`), `applications` enforces `UNIQUE(user_id, job_id)` in SQLite and explicitly checks for an existing row before inserting, returning HTTP `409 Conflict` if already applied.
3. **What happens if the backend server goes offline while using the app?**
   *Answer*: `src/services/mockApi.js` never fakes success or falls back to stale mock data. `api.js` throws a network/server error, `jobsSlice`/`applicationsSlice` enter the `rejected` state, `asyncStateSlice` sets `connectionStatus = 'disconnected'`, and `ConnectionBanner` / `ErrorBanner` display the error with a **Retry** button.
4. **How does `React.lazy` improve performance, and what happens on direct URL refresh in production?**
   *Answer*: `React.lazy` splits each route into a separate JS chunk loaded on demand when navigated to (`dist/assets/JobsPage-*.js`, etc.). In production, `server/index.js` serves `dist/` and falls back non-`/api` `GET` routes to `dist/index.html` so React Router can handle direct refreshes on `/jobs` or `/dashboard`.
5. **How do you test the app without corrupting the live database?**
   *Answer*: `server/__tests__/backendIntegration.test.js` sets `DB_PATH` to a temporary file in `os.tmpdir()`, runs full Express + SQLite HTTP tests, and deletes the temporary DB in `afterAll`. Frontend UI tests use Vitest + React Testing Library (`jsdom`) with mocked `fetch`.
