import api from "../utils/api";

/** The in-app one-question feedback (stored without your user id). */
export const feedbackApi = {
  send: (text, path) => api.post("/feedback", { text, path }).then(() => true),
};
