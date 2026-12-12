import api from "../utils/api";

export const webpushApi = {
  subscribe: (subscription) => api.post("/integrations/webpush/subscribe", { subscription }).then((r) => r.data),
  unsubscribe: (endpoint) => api.post("/integrations/webpush/unsubscribe", { endpoint }).then((r) => r.data),
  test: () => api.post("/integrations/webpush/test").then((r) => r.data),
  /** Done / Snooze for the reminder a push carried (its one-task token, no login needed). */
  action: (token, action) => api.post("/push-actions", { token, action }).then((r) => r.data),
};
