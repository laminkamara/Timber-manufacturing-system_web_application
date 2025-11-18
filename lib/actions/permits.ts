"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getAllPermits() {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("permits")
    .select(`
      *,
      job_requests (
        id,
        title,
        location,
        description,
        start_date,
        end_date,
        budget,
        timber_categories (name)
      ),
      operators:users!permits_operator_id_fkey (first_name, last_name, email, phone, location),
      customers:users!permits_customer_id_fkey (first_name, last_name, email, phone)
    `)
    .order("issue_date", { ascending: false })

  if (error) {
    console.error("Error fetching permits:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function getPermitById(id: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("permits")
    .select(`
      *,
      job_requests (*),
      operators:users!permits_operator_id_fkey (*),
      customers:users!permits_customer_id_fkey (*)
    `)
    .eq("id", id)
    .single()

  if (error) {
    console.error("Error fetching permit:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function createPermit(permitData: any) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("permits")
    .insert(permitData)
    .select()
    .single()

  if (error) {
    console.error("Error creating permit:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  revalidatePath("/operator")
  return { data, error: null }
}

export async function updatePermit(id: string, updates: any) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("permits")
    .update({
      ...updates,
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .select()
    .single()

  if (error) {
    console.error("Error updating permit:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  revalidatePath("/operator")
  return { data, error: null }
}

export async function deletePermit(id: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from("permits")
    .delete()
    .eq("id", id)

  if (error) {
    console.error("Error deleting permit:", error)
    return { error }
  }

  revalidatePath("/admin")
  revalidatePath("/operator")
  return { error: null }
}

export async function revokePermit(id: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("permits")
    .update({
      status: "revoked",
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .select()
    .single()

  if (error) {
    console.error("Error revoking permit:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  revalidatePath("/operator")
  return { data, error: null }
}

