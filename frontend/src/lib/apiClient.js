import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

let unauthorizedHandler = null;
let unauthorizedInterceptorId = null;

function isLoginRequest(url) {
  return typeof url === "string" && url.includes("/auth/login");
}

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common["Authorization"];
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;

  if (unauthorizedInterceptorId !== null) return;

  unauthorizedInterceptorId = api.interceptors.response.use(undefined, (error) => {
    if (
      error.response?.status === 401 &&
      unauthorizedHandler &&
      !isLoginRequest(error.config?.url)
    ) {
      unauthorizedHandler(error);
    }
    return Promise.reject(error);
  });
}

export { api };
export default api;
