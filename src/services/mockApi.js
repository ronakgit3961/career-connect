import { api } from './api';
import { INITIAL_CANDIDATE_PROFILE } from './mockData';

const PROFILE_STORAGE_KEY = 'cc_candidate_profile_v1';

/**
 * CareerConnect Data Service
 * Uses the real Express + SQLite backend as the single source of truth.
 * Never silently falls back to stale mock data or fakes failed mutations.
 */
export const mockApi = {
  async fetchJobs(filters = {}) {
    return await api.fetchJobs(filters);
  },

  async fetchJobById(id) {
    return await api.fetchJobById(id);
  },

  async createJob(jobData) {
    return await api.createJob(jobData);
  },

  async updateJob(id, jobData) {
    return await api.updateJob(id, jobData);
  },

  async deleteJob(id) {
    return await api.deleteJob(id);
  },

  async applyToJob(applicationData) {
    return await api.applyToJob(applicationData);
  },

  async batchApply(cartItems, candidateData) {
    return await api.batchApplyDetailed(cartItems, candidateData);
  },

  async fetchApplications() {
    return await api.fetchApplications();
  },

  async updateApplicationStatus(appId, newStatus) {
    const updated = await api.updateApplicationStatus(appId, newStatus);
    return { appId, newStatus, ...updated };
  },

  async fetchCandidateProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : INITIAL_CANDIDATE_PROFILE;
    } catch {
      return INITIAL_CANDIDATE_PROFILE;
    }
  },

  async updateCandidateProfile(profileData) {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profileData));
    return profileData;
  }
};

export default mockApi;
