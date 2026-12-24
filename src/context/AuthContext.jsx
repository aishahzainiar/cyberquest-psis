
import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { forgetClass } from '../lib/myClass'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  async function loadProfile(currentUser) {
    if (!currentUser) {
      setProfile(null)
      return
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*') // also works before user_profile.sql adds its columns
      .eq('id', currentUser.id)
      .maybeSingle()

    if (error) {
      console.error('Profile error:', error.message)
      setProfile(null)
      return
    }

    setProfile(data)
  }

  useEffect(() => {
    let mounted = true

    async function initialiseAuth() {
      const { data } = await supabase.auth.getSession()

      if (mounted) {
        const currentUser = data.session?.user ?? null
        setUser(currentUser)
        await loadProfile(currentUser)
        setLoading(false)
      }
    }

    initialiseAuth()

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!mounted) return

        const currentUser = session?.user ?? null
        setUser(currentUser)

        if (!currentUser) setProfile(null)
        else {
          setTimeout(() => {
            if (mounted) loadProfile(currentUser)
          }, 0)
        }

        setLoading(false)
      }
    )

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  async function login(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) throw error
    return data
  }

  function refreshProfile() {
    return loadProfile(user)
  }

  async function logout() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    forgetClass()
  }

  return (
    <AuthContext.Provider value={{
      user, profile, loading, login, logout, refreshProfile
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
