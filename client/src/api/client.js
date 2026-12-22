// Обгортка над fetch для звернень до REST API сервера.
const TOKEN_KEY = 'hotel_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function request(method, url, body) {
  const token = tokenStore.get();
  const res = await fetch(`/api${url}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Помилка ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const qs = (params) => {
  const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  // авторизація
  login: (email, password) => request('POST', '/auth/login', { email, password }),
  register: (data) => request('POST', '/auth/register', data),
  me: () => request('GET', '/auth/me'),
  updateProfile: (data) => request('PUT', '/auth/me', data),
  favorites: () => request('GET', '/auth/me/favorites'),
  addFavorite: (roomId) => request('POST', `/auth/me/favorites/${roomId}`),
  removeFavorite: (roomId) => request('DELETE', `/auth/me/favorites/${roomId}`),
  // номери
  rooms: (params = {}) => request('GET', `/rooms${qs(params)}`),
  room: (id) => request('GET', `/rooms/${id}`),
  roomBusy: (id) => request('GET', `/rooms/${id}/busy`),
  quote: (id, { checkIn, checkOut, guests, promo, extras = [] }) =>
    request('GET', `/rooms/${id}/quote${qs({ checkIn, checkOut, guests, promo, extras: extras.join(',') })}`),
  roomCalendar: (id, from, days = 62) => request('GET', `/rooms/${id}/calendar${qs({ from, days })}`),
  filterMeta: () => request('GET', '/rooms/meta/filters'),
  pricingMeta: () => request('GET', '/rooms/meta/pricing'),
  checkPromo: (code, nights) => request('GET', `/rooms/meta/promo${qs({ code, nights })}`),
  reviews: (id) => request('GET', `/rooms/${id}/reviews`),
  addReview: (id, data) => request('POST', `/rooms/${id}/reviews`, data),
  // бронювання
  myBookings: () => request('GET', '/bookings/my'),
  createBooking: (data) => request('POST', '/bookings', data),
  cancelBooking: (id) => request('PATCH', `/bookings/${id}/cancel`),
  // адміністрування
  admin: {
    stats: () => request('GET', '/admin/stats'),
    bookings: (status, q) => request('GET', `/admin/bookings${qs({ status, q })}`),
    setBookingStatus: (id, status) => request('PATCH', `/admin/bookings/${id}`, { status }),
    rooms: () => request('GET', '/admin/rooms'),
    createRoom: (data) => request('POST', '/admin/rooms', data),
    updateRoom: (id, data) => request('PUT', `/admin/rooms/${id}`, data),
    deleteRoom: (id) => request('DELETE', `/admin/rooms/${id}`),
    users: () => request('GET', '/admin/users'),
    updateUser: (id, data) => request('PATCH', `/admin/users/${id}`, data),
  },
};

api.latestReviews = (limit = 6) => request('GET', `/rooms/reviews/latest?limit=${limit}`);
api.hotelSummary = () => request('GET', '/rooms/summary/public');
api.sendMessage = (data) => request('POST', '/messages', data);
api.admin.messages = () => request('GET', '/admin/messages');
api.admin.setMessageStatus = (id, status) => request('PATCH', `/admin/messages/${id}`, { status });
api.admin.deleteMessage = (id) => request('DELETE', `/admin/messages/${id}`);
api.admin.createBooking = (data) => request('POST', '/admin/bookings', data);
api.admin.promos = () => request('GET', '/admin/promos');
api.admin.createPromo = (data) => request('POST', '/admin/promos', data);
api.admin.updatePromo = (id, data) => request('PUT', `/admin/promos/${id}`, data);
api.admin.deletePromo = (id) => request('DELETE', `/admin/promos/${id}`);
