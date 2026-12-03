import api from "../utils/api";

/** Groups: class sections, clubs, hostel floors. The owner and admins send one reminder to everyone. */
export const groupsApi = {
  mine: () => api.get("/groups").then((r) => r.data),
  create: (name) => api.post("/groups", { name }).then((r) => r.data),
  join: (code) => api.post("/groups/join", { code }).then((r) => r.data),
  detail: (id) => api.get(`/groups/${id}`).then((r) => r.data),
  rename: (id, name) => api.patch(`/groups/${id}`, { name }).then((r) => r.data),
  remove: (id) => api.delete(`/groups/${id}`).then((r) => r.data),
  leave: (id) => api.post(`/groups/${id}/leave`).then((r) => r.data),
  setRole: (id, memberId, role) => api.put(`/groups/${id}/members/${memberId}/role`, { role }).then((r) => r.data),
  removeMember: (id, memberId) => api.delete(`/groups/${id}/members/${memberId}`).then((r) => r.data),
  posts: (id) => api.get(`/groups/${id}/posts`).then((r) => r.data),
  post: (id, body) => api.post(`/groups/${id}/posts`, body).then((r) => r.data),
  editPost: (id, postId, body) => api.patch(`/groups/${id}/posts/${postId}`, body).then((r) => r.data),
  deletePost: (id, postId) => api.delete(`/groups/${id}/posts/${postId}`).then((r) => r.data),
  /** A whole date sheet at once: items = [{title, due_date | schedule_type+time_of_day(+weekdays), category, note}] */
  postMany: (id, items) => api.post(`/groups/${id}/posts/bulk`, { items }).then((r) => r.data),
  /** Owner/admins: who ticked it, who saw it, who has not seen it. */
  postStatus: (id, postId) => api.get(`/groups/${id}/posts/${postId}/status`).then((r) => r.data),
  /** Member: "I saw this group reminder" (taskId = my own copy). */
  seen: (taskId) => api.post("/groups/seen", { task_id: taskId }).then((r) => r.data),
  /** Member: Going / Maybe / Can't ("going" | "maybe" | "no") on an event (taskId = my own copy). */
  rsvp: (taskId, answer) => api.post("/groups/rsvp", { task_id: taskId, answer }).then((r) => r.data),
  report: (id, reason) => api.post(`/groups/${id}/report`, { reason }).then((r) => r.data),
};
