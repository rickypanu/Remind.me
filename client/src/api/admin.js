import api from "../utils/api";

/** Admin-only (the server checks is_admin on every call). */
export const adminApi = {
  overview: (days = 7) => api.get("/admin/overview", { params: { days } }).then((r) => r.data),
  // "Send an update to everyone": Updates page, Telegram, e-mail
  audience: () => api.get("/admin/announce/audience").then((r) => r.data),
  jobs: () => api.get("/admin/announce/jobs").then((r) => r.data),
  testAnnouncement: (title, body) => api.post("/admin/announce/test", { title, body }).then((r) => r.data),
  announce: (payload) => api.post("/admin/announce", payload).then((r) => r.data),
  resumeAnnouncement: (id) => api.post(`/admin/announce/${encodeURIComponent(id)}/resume`).then((r) => r.data),
};
