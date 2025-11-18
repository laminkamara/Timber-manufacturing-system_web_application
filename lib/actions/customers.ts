"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getAllCustomers() {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("customer_profiles")
    .select(`
      *,
      users (*)
    `)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error fetching customers:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function getCustomerById(id: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("customer_profiles")
    .select(`
      *,
      users (*)
    `)
    .eq("id", id)
    .single()

  if (error) {
    console.error("Error fetching customer:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function createCustomer(customerData: any) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("customer_profiles")
    .insert(customerData)
    .select()
    .single()

  if (error) {
    console.error("Error creating customer:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  return { data, error: null }
}

export async function updateCustomer(id: string, updates: any) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("customer_profiles")
    .update({
      ...updates,
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .select()
    .single()

  if (error) {
    console.error("Error updating customer:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  return { data, error: null }
}

export async function deleteCustomer(id: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from("customer_profiles")
    .delete()
    .eq("id", id)

  if (error) {
    console.error("Error deleting customer:", error)
    return { error }
  }

  revalidatePath("/admin")
  return { error: null }
}

