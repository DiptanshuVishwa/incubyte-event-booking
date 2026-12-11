import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common["Authorization"];
  }
}

export function setUnauthorizedHandler(handler) {
  api.interceptors.response.use(undefined, (error) => {
    if (error.response?.status === 401 && handler) {
      handler(error);
    }
    return Promise.reject(error);
  });
}

export { api };
export default api;
