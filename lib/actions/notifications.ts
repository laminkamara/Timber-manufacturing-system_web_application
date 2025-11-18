"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getAllNotifications(userId?: string) {
  const supabase = await createClient()
  
  let query = supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })

  if (userId) {
    query = query.eq("user_id", userId)
  }

  const { data, error } = await query

  if (error) {
    console.error("Error fetching notifications:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function getUnreadNotificationsCount(userId: string) {
  const supabase = await createClient()
  
  const { count, error } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("read", false)

  if (error) {
    console.error("Error fetching unread count:", error)
    return { count: 0, error }
  }

  return { count: count || 0, error: null }
}

export async function createNotification(notificationData: {
  user_id: string
  title: string
  message: string
  type: string
  link?: string
}) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("notifications")
    .insert(notificationData)
    .select()
    .single()

  if (error) {
    console.error("Error creating notification:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { data, error: null }
}

export async function markNotificationAsRead(notificationId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("id", notificationId)
    .select()
    .single()

  if (error) {
    console.error("Error marking notification as read:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { data, error: null }
}

export async function markAllNotificationsAsRead(userId: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("user_id", userId)
    .eq("read", false)

  if (error) {
    console.error("Error marking all notifications as read:", error)
    return { error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { error: null }
}

export async function deleteNotification(id: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", id)

  if (error) {
    console.error("Error deleting notification:", error)
    return { error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { error: null }
}

