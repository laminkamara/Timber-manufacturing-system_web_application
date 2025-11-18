"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getAllTimberCategories() {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("timber_categories")
    .select("*")
    .order("name", { ascending: true })

  if (error) {
    console.error("Error fetching timber categories:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function getTimberCategoryById(id: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("timber_categories")
    .select("*")
    .eq("id", id)
    .single()

  if (error) {
    console.error("Error fetching timber category:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function createTimberCategory(categoryData: any) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("timber_categories")
    .insert(categoryData)
    .select()
    .single()

  if (error) {
    console.error("Error creating timber category:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  return { data, error: null }
}

export async function updateTimberCategory(id: string, updates: any) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("timber_categories")
    .update({
      ...updates,
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .select()
    .single()

  if (error) {
    console.error("Error updating timber category:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  return { data, error: null }
}

export async function deleteTimberCategory(id: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from("timber_categories")
    .delete()
    .eq("id", id)

  if (error) {
    console.error("Error deleting timber category:", error)
    return { error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  return { error: null }
}

