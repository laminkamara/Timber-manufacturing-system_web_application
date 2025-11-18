"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getAllMessages(userId?: string) {
  const supabase = await createClient()
  
  let query = supabase
    .from("messages")
    .select(`
      *,
      sender:users!messages_sender_id_fkey (id, first_name, last_name, email, role),
      receiver:users!messages_receiver_id_fkey (id, first_name, last_name, email, role),
      job_requests (id, title)
    `)
    .order("created_at", { ascending: false })

  if (userId) {
    query = query.or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
  }

  const { data, error } = await query

  if (error) {
    console.error("Error fetching messages:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function getMessagesByConversation(userId1: string, userId2: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("messages")
    .select(`
      *,
      sender:users!messages_sender_id_fkey (id, first_name, last_name, email, role),
      receiver:users!messages_receiver_id_fkey (id, first_name, last_name, email, role)
    `)
    .or(`and(sender_id.eq.${userId1},receiver_id.eq.${userId2}),and(sender_id.eq.${userId2},receiver_id.eq.${userId1})`)
    .order("created_at", { ascending: true })

  if (error) {
    console.error("Error fetching conversation:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function createMessage(messageData: {
  sender_id: string
  receiver_id: string
  content: string
  job_id?: string
}) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("messages")
    .insert(messageData)
    .select()
    .single()

  if (error) {
    console.error("Error creating message:", error)
    return { data: null, error }
  }

  // Create notification for receiver
  await supabase.from("notifications").insert({
    user_id: messageData.receiver_id,
    title: "New Message",
    message: `You have a new message from ${messageData.sender_id}`,
    type: "info",
    link: "/admin/messages"
  })

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { data, error: null }
}

export async function markMessageAsRead(messageId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("messages")
    .update({ read: true })
    .eq("id", messageId)
    .select()
    .single()

  if (error) {
    console.error("Error marking message as read:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { data, error: null }
}

export async function deleteMessage(id: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from("messages")
    .delete()
    .eq("id", id)

  if (error) {
    console.error("Error deleting message:", error)
    return { error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { error: null }
}

