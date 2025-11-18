"use client"

import { createContext, useContext, useState, useEffect, useMemo, type ReactNode } from "react"
import type { User as SupabaseUser } from "@supabase/supabase-js"
import type { UserRole } from "@/lib/types"
import { createBrowserClient } from "@/lib/supabase/client"

interface User {
  id: string
  email: string
  role: UserRole
  firstName: string
  lastName: string
  blocked: boolean
  approved?: boolean
}

interface AuthContextType {
  user: User | null
  supabaseUser: SupabaseUser | null
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; user?: User }>
  logout: () => void
  register: (data: RegisterData) => Promise<{ success: boolean; error?: string }>
  isLoading: boolean
  refreshUser: () => Promise<void>
}

interface RegisterData {
  email: string
  password: string
  role: UserRole
  firstName: string
  lastName: string
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const supabase = useMemo(() => createBrowserClient(), [])

  const loadUser = async (supabaseUser: SupabaseUser) => {
    try {
      const { data, error } = await supabase.from("users").select("*").eq("id", supabaseUser.id).single()

      if (error) throw error

      setUser({
        id: data.id,
        email: data.email,
        role: data.role,
        firstName: data.first_name,
        lastName: data.last_name,
        blocked: data.blocked,
        approved: data.approved,
      })
    } catch (error) {
      console.error("[v0] Error loading user:", error)
      setUser(null)
    }
  }

  const refreshUser = async () => {
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser()
    if (currentUser) {
      await loadUser(currentUser)
    }
  }

  useEffect(() => {
    const initAuth = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession()

        if (session?.user) {
          setSupabaseUser(session.user)

          // Don't allow loadUser to block initialization forever.
          // Wait up to 5s for loadUser to complete, otherwise continue and show UI.
          await Promise.race([
            loadUser(session.user),
            new Promise<void>((res) => setTimeout(res, 5000)),
          ])
        }
      } catch (error) {
        console.error("[v0] Error initializing auth:", error)
      } finally {
        setIsLoading(false)
      }
    }

    initAuth()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        // Update supabaseUser and fire off a non-blocking loadUser so
        // auth state changes don't hang the UI if DB calls are slow.
        setSupabaseUser(session.user)
        loadUser(session.user).catch((err) => console.error('[v0] Error loading user on auth change:', err))
      } else {
        setSupabaseUser(null)
        setUser(null)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const login = async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) throw error

      if (data.user) {
        setSupabaseUser(data.user)
        await loadUser(data.user)
        
        // Get the user data to return
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("*")
          .eq("id", data.user.id)
          .single()

        if (userError) throw userError

        const currentUser = {
          id: userData.id,
          email: userData.email,
          role: userData.role,
          firstName: userData.first_name,
          lastName: userData.last_name,
          blocked: userData.blocked,
          approved: userData.approved,
        }

        return { success: true, user: currentUser }
      }

      return { success: false, error: "Login failed" }
    } catch (error: any) {
      return { success: false, error: error.message || "Login failed" }
    }
  }

  const logout = async () => {
    await supabase.auth.signOut()
    setUser(null)
    setSupabaseUser(null)
  }

  const register = async (data: RegisterData) => {
    try {
      // Create auth user - the database trigger will automatically create the profile
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || window.location.origin,
          data: {
            first_name: data.firstName,
            last_name: data.lastName,
            role: data.role,
          },
        },
      })

      if (authError) throw authError

      if (!authData.user) {
        throw new Error("User creation failed")
      }

      // The database trigger (handle_new_user) automatically creates:
      // 1. User record in users table
      // 2. Role-specific profile (operator_profiles or customer_profiles)
      // No need for manual insertion here

      return { success: true }
    } catch (error: any) {
      console.error("[v0] Registration error:", error)
      return { success: false, error: error.message || "Registration failed" }
    }
  }

  return (
    <AuthContext.Provider value={{ user, supabaseUser, login, logout, register, isLoading, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
