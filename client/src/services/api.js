import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

// Automatically attach JWT token to every outgoing request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Extract readable error messages from API responses
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error?.response?.data?.message || error?.message || fallback;
}

export const authApi = {
  signup: (payload) => api.post('/auth/signup', payload).then((res) => res.data),
  login: (payload) => api.post('/auth/login', payload).then((res) => res.data),
  logout: () => api.post('/auth/logout').then((res) => res.data),
  getMe: () => api.get('/auth/me').then((res) => res.data),
};

export const postsApi = {
  getAll: (params) => api.get('/posts', { params }).then((res) => res.data),
  getStats: () => api.get('/posts/stats').then((res) => res.data),
  getById: (id) => api.get(`/posts/${id}`).then((res) => res.data),
  create: (payload) => api.post('/posts', payload).then((res) => res.data),
  update: (id, payload) => api.put(`/posts/${id}`, payload).then((res) => res.data),
  delete: (id) => api.delete(`/posts/${id}`).then((res) => res.data),
};

export const aiApi = {
  generate: (payload) => api.post('/ai/generate', payload).then((res) => res.data),
  getLogs: (limit = 10) => api.get('/ai/logs', { params: { limit } }).then((res) => res.data),
};

export const uploadApi = {
  uploadImage: (file, postId = null) => {
    const formData = new FormData();
    formData.append('image', file);
    if (postId) {
      formData.append('postId', postId);
    }
    return api
      .post('/upload/image', formData)
      .then((res) => res.data);
  },
};

export const instagramApi = {
  connect: (payload = {}) => api.post('/instagram/connect', payload).then((res) => res.data),
  disconnect: () => api.post('/instagram/disconnect').then((res) => res.data),
  publishNow: (postId) => api.post(`/instagram/publish/${postId}`).then((res) => res.data),
};

export default api;
