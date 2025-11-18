"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getAllOperators() {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("operator_profiles")
    .select(`
      *,
      users (*)
    `)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error fetching operators:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function getOperatorById(id: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("operator_profiles")
    .select(`
      *,
      users (*)
    `)
    .eq("id", id)
    .single()

  if (error) {
    console.error("Error fetching operator:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function createOperator(operatorData: any) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("operator_profiles")
    .insert(operatorData)
    .select()
    .single()

  if (error) {
    console.error("Error creating operator:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  return { data, error: null }
}

export async function updateOperator(id: string, updates: any) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("operator_profiles")
    .update({
      ...updates,
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .select()
    .single()

  if (error) {
    console.error("Error updating operator:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  return { data, error: null }
}

export async function deleteOperator(id: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from("operator_profiles")
    .delete()
    .eq("id", id)

  if (error) {
    console.error("Error deleting operator:", error)
    return { error }
  }

  revalidatePath("/admin")
  return { error: null }
}

export async function approveOperator(id: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("operator_profiles")
    .update({
      approved: true,
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .select()
    .single()

  if (error) {
    console.error("Error approving operator:", error)
    return { data: null, error }
  }

  // Create notification
  await supabase.from("notifications").insert({
    user_id: id,
    title: "Application Approved",
    message: "Congratulations! Your operator application has been approved.",
    type: "success",
  })

  revalidatePath("/admin")
  return { data, error: null }
}

