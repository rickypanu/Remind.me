import api from "../utils/api";

/** Admin-only (the server checks is_admin on every call). */
export const adminApi = {
  overview: (days = 7) => api.get("/admin/overview", { params: { days } }).then((r) => r.data),
};
