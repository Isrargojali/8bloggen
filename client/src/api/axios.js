import axios from "axios";

const instance = axios.create({
  baseURL: "/api",
});

// Attach token to each outgoing request
instance.interceptors.request.use((config) => {
  // Check for both "token" and "authToken" for backward compatibility
  const token = localStorage.getItem("token") || localStorage.getItem("authToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor to handle expired or invalid sessions
instance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear all stored credentials
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      localStorage.removeItem("authToken");

      // Redirect to login if on a protected route
      if (typeof window !== "undefined") {
        const currentPath = window.location.pathname;
        const publicAuthRoutes = ["/login", "/signup", "/admin/login"];
        if (!publicAuthRoutes.includes(currentPath)) {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  }
);

export default instance;
