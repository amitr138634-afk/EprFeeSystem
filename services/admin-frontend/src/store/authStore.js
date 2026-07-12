import { create } from 'zustand'
import { authApi } from '../services/api'

// Flatten a nested menu tree into the set of all codes it contains (used by
// route guards: a route is allowed if its menuCode is in this set).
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
// Menus live in their own localStorage key (too large for a JWT claim) and are
// re-fetched from /auth/menus/ after mount via refreshMenus().
function decodeAuthFromStorage() {
  const token = localStorage.getItem('access_token')
  if (!token) return { user: null, currentSession: null, isAuthenticated: false, menus: [], menuCodes: [], canManageAccess: false }
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    if (payload.exp * 1000 <= Date.now()) {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      localStorage.removeItem('menus')
      localStorage.removeItem('can_manage_access')
      return { user: null, currentSession: null, isAuthenticated: false, menus: [], menuCodes: [], canManageAccess: false }
    }
    const menus = readMenus()
    return {
      user: {
        id: payload.user_id,
        email: payload.email,
        username: payload.username || '',
        full_name: payload.full_name,
        role: payload.role,
        school_id: payload.school_id,
        school_name: payload.school_name || '',
      },
      currentSession: payload.current_session ? {
        session_year: payload.current_session,
        id: payload.session_id,
      } : null,
      isAuthenticated: true,
      menus,
      menuCodes: flattenCodes(menus),
      canManageAccess: localStorage.getItem('can_manage_access') === 'true',
    }
  } catch {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('menus')
    localStorage.removeItem('can_manage_access')
    return { user: null, currentSession: null, isAuthenticated: false, menus: [], menuCodes: [], canManageAccess: false }
  }
}

const useAuthStore = create((set, get) => ({
  ...decodeAuthFromStorage(),

  login: (user, tokens, session, menus = [], canManageAccess = false) => {
    localStorage.setItem('access_token', tokens.access)
    localStorage.setItem('refresh_token', tokens.refresh)
    localStorage.setItem('menus', JSON.stringify(menus))
    localStorage.setItem('can_manage_access', canManageAccess ? 'true' : 'false')
    set({
      user,
      currentSession: session,
      isAuthenticated: true,
      menus,
      menuCodes: flattenCodes(menus),
      canManageAccess,
    })
  },

  // Re-fetch effective menus (e.g. after reload, or after role/override changes)
  // so the nav stays correct without a fresh login.
  refreshMenus: async () => {
    try {
      const res = await authApi.myMenus()
      const menus = res.data.menus || []
      const canManageAccess = !!res.data.can_manage_access
      localStorage.setItem('menus', JSON.stringify(menus))
      localStorage.setItem('can_manage_access', canManageAccess ? 'true' : 'false')
      set({ menus, menuCodes: flattenCodes(menus), canManageAccess })
    } catch {
      /* keep existing menus on failure */
    }
  },

  changeSession: async (sessionId) => {
    try {
      const response = await authApi.changeSession({ session_id: sessionId })
      localStorage.setItem('access_token', response.data.access)
      localStorage.setItem('refresh_token', response.data.refresh)
      set({ currentSession: response.data.current_session })
      window.location.reload()
    } catch (error) {
      console.error('Failed to change session:', error)
      throw error
    }
  },

  logout: () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('menus')
    localStorage.removeItem('can_manage_access')
    set({ user: null, currentSession: null, isAuthenticated: false, menus: [], menuCodes: [], canManageAccess: false })
  },

  setUser: (user) => set({ user, isAuthenticated: true }),

  initAuth: () => set(decodeAuthFromStorage()),
}))

export default useAuthStore
