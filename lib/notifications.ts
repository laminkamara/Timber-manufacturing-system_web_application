import { createBrowserClient } from "@/lib/supabase/client"
import type { Notification } from "./types"

const supabase = createBrowserClient()

export async function createNotification(
  userId: string,
  title: string,
  message: string,
  type: "info" | "success" | "warning" | "error",
  link?: string,
): Promise<Notification | null> {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .insert({
        user_id: userId,
        title,
        message,
        type,
        read: false,
        link,
      })
      .select()
      .single()

    if (error) throw error

    return {
      id: data.id,
      userId: data.user_id,
      title: data.title,
      message: data.message,
      type: data.type,
      read: data.read,
      createdAt: data.created_at,
      link: data.link,
    }
  } catch (error) {
    console.error("[v0] Error creating notification:", error)
    return null
  }
}

export async function addNotification(notification: Omit<Notification, 'id' | 'createdAt'>) {
  return await createNotification(
    notification.userId,
    notification.title,
    notification.message,
    notification.type,
    notification.link
  )
}

export async function getUserNotifications(userId: string): Promise<Notification[]> {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })

    if (error) throw error

    return (data || []).map(n => ({
      id: n.id,
      userId: n.user_id,
      title: n.title,
      message: n.message,
      type: n.type,
      read: n.read,
      createdAt: n.created_at,
      link: n.link,
    }))
  } catch (error) {
    console.error("[v0] Error getting user notifications:", error)
    return []
  }
}

export async function markNotificationAsRead(notificationId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("id", notificationId)

    if (error) throw error
    return true
  } catch (error) {
    console.error("[v0] Error marking notification as read:", error)
    return false
  }
}

export async function markAllNotificationsAsRead(userId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userId)
      .eq("read", false)

    if (error) throw error
    return true
  } catch (error) {
    console.error("[v0] Error marking all notifications as read:", error)
    return false
  }
}

export async function getUnreadCount(userId: string): Promise<number> {
  try {
    const { count, error } = await supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("read", false)

    if (error) throw error
    return count || 0
  } catch (error) {
    console.error("[v0] Error getting unread count:", error)
    return 0
  }
}
