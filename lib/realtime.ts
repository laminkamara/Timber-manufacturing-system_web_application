import { createBrowserClient } from "./supabase/client"
import { RealtimeChannel } from "@supabase/supabase-js"

export type RealtimeCallback<T = any> = (payload: {
  eventType: "INSERT" | "UPDATE" | "DELETE"
  new: T
  old: T
}) => void

/**
 * Subscribe to real-time changes on a table
 */
export function subscribeToTable<T = any>(
  tableName: string,
  callback: RealtimeCallback<T>,
  filter?: string
): RealtimeChannel {
  const supabase = createBrowserClient()
  
  let channel = supabase
    .channel(`${tableName}_changes`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: tableName,
        filter: filter,
      },
      (payload: any) => {
        callback({
          eventType: payload.eventType,
          new: payload.new as T,
          old: payload.old as T,
        })
      }
    )
    .subscribe()

  return channel
}

/**
 * Subscribe to notifications for a specific user
 */
export function subscribeToNotifications(userId: string, callback: RealtimeCallback) {
  return subscribeToTable("notifications", callback, `user_id=eq.${userId}`)
}

/**
 * Subscribe to messages for a specific user
 */
export function subscribeToMessages(userId: string, callback: RealtimeCallback) {
  const supabase = createBrowserClient()
  
  return supabase
    .channel(`messages_${userId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "messages",
        filter: `sender_id=eq.${userId}`,
      },
      callback as any
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "messages",
        filter: `receiver_id=eq.${userId}`,
      },
      callback as any
    )
    .subscribe()
}

/**
 * Subscribe to job requests
 */
export function subscribeToJobs(callback: RealtimeCallback, filter?: string) {
  return subscribeToTable("job_requests", callback, filter)
}

/**
 * Subscribe to operator profiles
 */
export function subscribeToOperators(callback: RealtimeCallback) {
  return subscribeToTable("operator_profiles", callback)
}

/**
 * Subscribe to permits
 */
export function subscribeToPermits(callback: RealtimeCallback, filter?: string) {
  return subscribeToTable("permits", callback, filter)
}

/**
 * Subscribe to payments
 */
export function subscribeToPayments(userId: string, callback: RealtimeCallback) {
  const supabase = createBrowserClient()
  
  return supabase
    .channel(`payments_${userId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "payments",
        filter: `customer_id=eq.${userId}`,
      },
      callback as any
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "payments",
        filter: `operator_id=eq.${userId}`,
      },
      callback as any
    )
    .subscribe()
}

/**
 * Subscribe to job progress
 */
export function subscribeToJobProgress(jobId: string, callback: RealtimeCallback) {
  return subscribeToTable("job_progress", callback, `job_id=eq.${jobId}`)
}

/**
 * Subscribe to time entries
 */
export function subscribeToTimeEntries(userId: string, callback: RealtimeCallback) {
  return subscribeToTable("time_entries", callback, `operator_id=eq.${userId}`)
}

/**
 * Unsubscribe from a channel
 */
export async function unsubscribe(channel: RealtimeChannel) {
  await channel.unsubscribe()
}
