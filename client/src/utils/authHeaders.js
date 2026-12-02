// The logged-in student's JWT. Both sign-ins leave one, under different keys
// (the ones AuthContext writes): email/password and managed learners keep
// `jwt_token`, Google sign-in keeps `firebase_jwt`. Checking only `jwt_token`
// treats a Google learner as a guest (no stars on the subject page).
export function studentToken() {
  try {
    return localStorage.getItem('jwt_token') || localStorage.getItem('firebase_jwt') || ''
  } catch {
    return '' // storage blocked (private mode)
  }
}

// Attaches the logged-in student's JWT (manual login or Firebase) to a request.
export function authHeaders() {
  const token = studentToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}
