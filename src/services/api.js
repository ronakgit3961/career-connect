// CareerConnect Real REST API Client
// Handles authentication headers, network/server error envelopes, and backend communication

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || '/api';

const getAuthHeaders = () => {
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  };

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const token = localStorage.getItem('cc_auth_token');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
  } catch (err) {
    console.warn('Could not read auth token from storage', err);
  }

  return headers;
};

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, options);
  } catch (networkErr) {
    const error = new Error(
      'Unable to reach the CareerConnect backend server. Please verify the API server is running and retry.'
    );
    error.isNetworkError = true;
    error.cause = networkErr;
    throw error;
  }

  return await handleResponse(res);
}

async function handleResponse(res) {
  let data = null;
  let isJson = false;

  try {
    data = await res.json();
    isJson = true;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const errorMsg = data?.message || `HTTP ${res.status}: ${res.statusText || 'Request failed'}`;
    const error = new Error(errorMsg);
    error.status = res.status;
    error.data = data;
    error.isServerError = res.status >= 500;
    throw error;
  }

  if (!isJson || data === null) {
    const error = new Error('Invalid JSON response received from the CareerConnect server.');
    error.status = res.status;
    error.isInvalidResponse = true;
    throw error;
  }

  return data;
}

export const api = {
  // Jobs
  async fetchJobs(filters = {}) {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.category && filters.category !== 'All') params.set('category', filters.category);
    if (filters.workplaceType && filters.workplaceType !== 'All') params.set('workplaceType', filters.workplaceType);
    if (filters.experienceLevel && filters.experienceLevel !== 'All') params.set('experienceLevel', filters.experienceLevel);
    if (filters.jobType && filters.jobType !== 'All') params.set('jobType', filters.jobType);
    if (filters.minSalary) params.set('minSalary', filters.minSalary.toString());
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
    if (filters.page) params.set('page', filters.page.toString());
    params.set('limit', '100');

    const data = await request(`/jobs?${params.toString()}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });
    return data.jobs || [];
  },

  async fetchJobById(id) {
    const data = await request(`/jobs/${encodeURIComponent(id)}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });
    return data.job;
  },

  async createJob(jobData) {
    const data = await request('/jobs', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(jobData)
    });
    return data.job;
  },

  async updateJob(id, jobData) {
    const data = await request(`/jobs/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(jobData)
    });
    return data.job;
  },

  async deleteJob(id) {
    return await request(`/jobs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
  },

  async syncLiveJobs() {
    return await request('/jobs/sync', {
      method: 'POST',
      headers: getAuthHeaders()
    });
  },

  // Applications
  async fetchApplications() {
    const data = await request('/applications', {
      method: 'GET',
      headers: getAuthHeaders()
    });
    return data.applications || [];
  },

  async applyToJob(applicationData) {
    const data = await request('/applications', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(applicationData)
    });
    return data.application;
  },

  async batchApply(cartItems, candidateData) {
    const data = await request('/applications/batch', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ cartItems, candidateData })
    });
    return data.applications || [];
  },

  async batchApplyDetailed(cartItems, candidateData) {
    return await request('/applications/batch', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ cartItems, candidateData })
    });
  },

  async updateApplicationStatus(appId, newStatus) {
    const data = await request(`/applications/${encodeURIComponent(appId)}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status: newStatus })
    });
    return data.application;
  },

  // Saved Jobs / Bookmarks
  async fetchSavedJobs() {
    const data = await request('/saved-jobs', {
      method: 'GET',
      headers: getAuthHeaders()
    });
    return data.savedJobIds || [];
  },

  async toggleSavedJob(jobId, currentlySaved) {
    const method = currentlySaved ? 'DELETE' : 'POST';
    const data = await request(`/saved-jobs/${encodeURIComponent(jobId)}`, {
      method,
      headers: getAuthHeaders()
    });
    return data.savedJobIds || [];
  },

  // Authentication
  async login(email, password) {
    return await request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ email, password })
    });
  },

  async register(userData) {
    return await request('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(userData)
    });
  },

  async getMe() {
    const data = await request('/auth/me', {
      method: 'GET',
      headers: getAuthHeaders()
    });
    return data.user;
  },

  // Contact Inquiries (Candidate Portfolio)
  async submitContactInquiry(data) {
    return await request('/contact', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },

  async fetchContactInquiries() {
    const data = await request('/contact', {
      method: 'GET',
      headers: getAuthHeaders()
    });
    return data.inquiries || [];
  },

  // Portfolio Skills & Endorsements
  async fetchPortfolioSkills() {
    const data = await request('/portfolio/skills', {
      method: 'GET',
      headers: getAuthHeaders()
    });
    return data.skills || [];
  },

  async endorseSkill(skillName) {
    const data = await request(`/portfolio/skills/${encodeURIComponent(skillName)}/endorse`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return data.skill;
  },

  // Health
  async getHealth() {
    return await request('/health', {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });
  }
};

export default api;
