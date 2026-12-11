import { api } from "./apiClient";

export const authApi = {
  register: (payload) => api.post("/auth/register", payload).then((r) => r.data.user),
  login: (payload) => api.post("/auth/login", payload).then((r) => r.data),
  me: () => api.get("/users/me").then((r) => r.data.user),
};

export const eventsApi = {
  list: (params = {}) => api.get("/events", { params }).then((r) => r.data),
  search: (params = {}) => api.get("/events/search", { params }).then((r) => r.data),
  book: (eventId, tickets) =>
    api.post(`/events/${eventId}/book`, { tickets }).then((r) => r.data.booking),
  create: (payload) => api.post("/events", payload).then((r) => r.data.event),
  update: (eventId, payload) =>
    api.put(`/events/${eventId}`, payload).then((r) => r.data.event),
  delete: (eventId) => api.delete(`/events/${eventId}`).then((r) => r.data),
  addSeats: (eventId, seats) =>
    api.post(`/events/${eventId}/add-seats`, { seats }).then((r) => r.data.event),
};

export const bookingsApi = {
  myBookings: () => api.get("/bookings/me").then((r) => r.data.bookings),
  cancel: (bookingId) =>
    api.post(`/bookings/${bookingId}/cancel`).then((r) => r.data.booking),
};
