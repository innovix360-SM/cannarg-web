import { supabase } from './supabaseClient.js'

async function getProfile(userId) {
  const { data } = await supabase
    .from('profiles').select('role, full_name').eq('id', userId).single()
  return data
}

export const auth = {
  async me() {
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) throw new Error('not_authenticated')
    const profile = await getProfile(user.id)
    return {
      id: user.id,
      email: user.email,
      full_name: profile?.full_name ?? user.user_metadata?.full_name ?? null,
      role: profile?.role ?? null,
      profile_type: profile?.role ?? null,
    }
  },

  async login(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    return data
  },

  async loginWithGoogle(returnTo) {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/OAuthConsent?returnTo=${encodeURIComponent(returnTo ?? '/')}` },
    })
    if (error) throw error
  },

  async logout(returnTo) {
    await supabase.auth.signOut()
    window.location.href = returnTo ?? '/login'
  },

  async register(email, password, fullName) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName ?? null } },
    })
    if (error) throw error
    return data
  },

  async verifyOtp(email, otpCode) {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: otpCode,
      type: 'email',
    })
    if (error) throw error
    return data
  },

  async resendOtp(email) {
    const { error } = await supabase.auth.resend({ type: 'signup', email })
    if (error) throw error
  },

  async updateMe(updates) {
    const { error } = await supabase.auth.updateUser({ data: updates })
    if (error) throw error
    if (updates.role || updates.full_name) {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase.from('profiles').upsert({
          id: user.id,
          ...(updates.role && { role: updates.role }),
          ...(updates.full_name && { full_name: updates.full_name }),
        })
      }
    }
  },

  async resetPassword(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/ResetPassword`,
    })
    if (error) throw error
  },

  setToken(_token) {
    // No-op in Supabase: session is managed automatically via cookies/localStorage
  },

  redirectToLogin(returnTo) {
    window.location.href = `/login${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`
  },
}
