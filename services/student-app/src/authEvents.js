// Tiny cross-module hook so plain axios interceptors (api.js, adminApi.js —
// not React components, can't use useAuth()) can trigger a logout when a
// request comes back 401 (expired/invalid token). AuthProvider sets
// onUnauthorized on mount; anything can call it.
export const authEvents = {
  onUnauthorized: null,
}
