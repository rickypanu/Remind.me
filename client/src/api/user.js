import api from "../utils/api";

/** Profile endpoints. Every function resolves with the response body, never an axios response. */
export const userApi = {
  me: (config) => api.get("/user/me", config).then((r) => r.data),
  rename: (username) => api.patch("/user/me", { username }).then((r) => r.data),
  setAvatarUrl: (avatarUrl) => api.patch("/user/me", { avatar_url: avatarUrl }).then((r) => r.data),
  /** Any of: email_backup, weekly_summary, onboarding_done (booleans). */
  setPrefs: (prefs) => api.patch("/user/me", prefs).then((r) => r.data),
  setVoice: (notifyTone, notifyLang) => api.patch("/user/me", { notify_tone: notifyTone, notify_lang: notifyLang }).then((r) => r.data),
  uploadAvatar: (file) => {
    const form = new FormData();
    form.append("avatar", file);
    return api
      .post("/user/avatar", form, { headers: { "Content-Type": "multipart/form-data" } })
      .then((r) => r.data);
  },
  remove: () => api.delete("/user/me").then((r) => r.data),
  // What quick add learned (categories, usual times, short forms). Encrypted on the server, used only in the browser.
  getQuickMemory: () => api.get("/user/me/quick-memory").then((r) => r.data),
  saveQuickMemory: (memory) => api.put("/user/me/quick-memory", { memory }).then((r) => r.data),
  forgetQuickMemory: () => api.delete("/user/me/quick-memory").then((r) => r.data),
};
