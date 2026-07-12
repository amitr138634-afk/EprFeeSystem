import { create } from 'zustand'
import { authApi } from '../services/api'

function flattenCodes(menus) {
  const codes = []
  const walk = (nodes) => (nodes || []).forEach(n => { codes.push(n.code); walk(n.children) })
  walk(menus)
  return codes
}

function readMenus() {
  try {
    return JSON.parse(localStorage.getItem('menus') || '[]')
  } catch {
    return []
  }
}

// Read the JWT synchronously so the store's *initial* state already reflects
// a logged-in session on full page reloads — PrivateRoute reads isAuthenticated
// on the very first render, before any useEffect (e.g. initAuth()) can run.
// Menus live in their own localStorage key and are re-fetched after mount.
function decodeAuthFromStorage() {
  const token = localStorage.getItem('access_token')
  if (!token) return { user: null, currentSession: null, isAuthenticated: false, menus: [], menuCodes: [] }
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    if (payload.exp * 1000 <= Date.now()) {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      localStorage.removeItem('menus')
      return { user: null, currentSession: null, isAuthenticated: false, menus: [], menuCodes: [] }
    }
    const menus = readMenus()
    return {
      user: {
        id: payload.user_id,
        email: payload.email,
        full_name: payload.full_name,
        role: payload.role,
        school_id: payload.school_id,
        school_name: payload.school_name || '',
      },
      currentSession: payload.current_session && payload.session_id ? {
        id: payload.session_id,
        session_year: payload.current_session,
      } : null,
      isAuthenticated: true,
      menus,
      menuCodes: flattenCodes(menus),
    }
  } catch {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('menus')
    return { user: null, currentSession: null, isAuthenticated: false, menus: [], menuCodes: [] }
  }
}

const useAuthStore = create((set) => ({
  ...decodeAuthFromStorage(),

  login: (user, tokens, session = null, menus = []) => {
    localStorage.setItem('access_token', tokens.access)
    localStorage.setItem('refresh_token', tokens.refresh)
    localStorage.setItem('menus', JSON.stringify(menus))
    set({ user, isAuthenticated: true, currentSession: session, menus, menuCodes: flattenCodes(menus) })
  },

  refreshMenus: async () => {
    try {
      const res = await authApi.myMenus()
      const menus = res.data.menus || []
      localStorage.setItem('menus', JSON.stringify(menus))
      set({ menus, menuCodes: flattenCodes(menus) })
    } catch {
      /* keep existing menus on failure */
    }
  },

  logout: () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('menus')
    set({ user: null, isAuthenticated: false, currentSession: null, menus: [], menuCodes: [] })
  },

  setUser: (user) => set({ user, isAuthenticated: true }),

  changeSession: (session) => set({ currentSession: session }),

  initAuth: () => set(decodeAuthFromStorage()),
}))

export default useAuthStore
