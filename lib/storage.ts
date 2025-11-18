// This file is kept for backwards compatibility but should not be used

export const STORAGE_KEYS = {
  USERS: "timber_users",
  OPERATORS: "timber_operators",
  CUSTOMERS: "timber_customers",
  JOBS: "timber_jobs",
  PERMITS: "timber_permits",
  RATINGS: "timber_ratings",
  NOTIFICATIONS: "timber_notifications",
  MESSAGES: "timber_messages",
  CURRENT_USER: "timber_current_user",
  TIMBER_CATEGORIES: "timber_categories",
  SYSTEM_REPORTS: "timber_reports",
  INITIALIZED: "timber_initialized",
} as const

export function getFromStorage<T>(key: string): T | null {
  console.warn("[v0] localStorage is deprecated. Use Supabase client instead.")
  return null
}

export function saveToStorage<T>(key: string, value: T): void {
  console.warn("[v0] localStorage is deprecated. Use Supabase client instead.")
}

export function removeFromStorage(key: string): void {
  console.warn("[v0] localStorage is deprecated. Use Supabase client instead.")
}

export function initializeSystem() {
  console.warn("[v0] localStorage initialization is deprecated. Use database seed scripts instead.")
}
