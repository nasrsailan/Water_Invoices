import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const api = axios.create({
  baseURL: 'http://localhost:8000/api/v1/',
});

// Attach Authorization header on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses: attempt token refresh, else force logout
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If 401 and we haven't retried yet, try refreshing the token
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      originalRequest.url !== 'token/' &&
      originalRequest.url !== 'token/refresh/'
    ) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('refresh_token');

      if (refreshToken) {
        try {
          const res = await axios.post('http://localhost:8000/api/v1/token/refresh/', {
            refresh: refreshToken,
          });
          const newAccess = res.data.access;
          const newRefresh = res.data.refresh || refreshToken;

          // Update the store
          useAuthStore.getState().login(newAccess, newRefresh);

          // Retry the original request with the new token
          originalRequest.headers.Authorization = `Bearer ${newAccess}`;
          return api(originalRequest);
        } catch {
          // Refresh failed — force logout
          useAuthStore.getState().logout();
          window.location.href = '/login';
          return Promise.reject(error);
        }
      } else {
        // No refresh token — force logout
        useAuthStore.getState().logout();
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default api;
