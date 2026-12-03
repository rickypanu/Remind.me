import api from "../utils/api";

/** Organizations (college, company, NGO ...). People ask to join with the code; an admin approves them. */
export const orgsApi = {
  mine: () => api.get("/orgs").then((r) => r.data),
  create: (name, type) => api.post("/orgs", { name, type }).then((r) => r.data),
  join: (code, note) => api.post("/orgs/join", { code, note: note || null }).then((r) => r.data),
  detail: (id) => api.get(`/orgs/${id}`).then((r) => r.data),
  rename: (id, name) => api.patch(`/orgs/${id}`, { name }).then((r) => r.data),
  newCode: (id) => api.post(`/orgs/${id}/code`).then((r) => r.data),
  remove: (id) => api.delete(`/orgs/${id}`).then((r) => r.data),
  leave: (id) => api.post(`/orgs/${id}/leave`).then((r) => r.data),
  cancel: (id) => api.delete(`/orgs/${id}/request`).then((r) => r.data),
  approve: (id, memberId) => api.post(`/orgs/${id}/requests/${memberId}/approve`).then((r) => r.data),
  approveAll: (id) => api.post(`/orgs/${id}/requests/approve-all`).then((r) => r.data),
  reject: (id, memberId) => api.post(`/orgs/${id}/requests/${memberId}/reject`).then((r) => r.data),
  setRole: (id, memberId, role) => api.put(`/orgs/${id}/members/${memberId}/role`, { role }).then((r) => r.data),
  removeMember: (id, memberId) => api.delete(`/orgs/${id}/members/${memberId}`).then((r) => r.data),
  createGroup: (id, name) => api.post(`/orgs/${id}/groups`, { name }).then((r) => r.data),
  stats: (id, days = 30) => api.get(`/orgs/${id}/stats`, { params: { days } }).then((r) => r.data),
  archiveGroup: (id, groupId, archived) => api.post(`/orgs/${id}/groups/${groupId}/archive`, { archived }).then((r) => r.data),
  archiveAll: (id) => api.post(`/orgs/${id}/archive-groups`).then((r) => r.data),
  joinGroup: (id, groupId) => api.post(`/orgs/${id}/groups/${groupId}/join`).then((r) => r.data),
};

// Small local cache of "my organizations" for the dashboard switcher (works offline, no extra wait on load).
const CACHE = "rm.orgs";
export function cachedOrgs() {
  try {
    return JSON.parse(localStorage.getItem(CACHE) || "[]");
  } catch {
    return [];
  }
}
export async function refreshOrgs() {
  const list = await orgsApi.mine();
  try {
    localStorage.setItem(CACHE, JSON.stringify(list.map(({ id, name, type, status }) => ({ id, name, type, status }))));
  } catch {
    /* storage full or blocked */
  }
  return list;
}
