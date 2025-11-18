"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getAllJobs() {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("job_requests")
    .select(`
      *,
      timber_categories (name),
      customers:users!job_requests_customer_id_fkey (first_name, last_name, email),
      job_operators (
        operator_id,
        status,
        users:users!job_operators_operator_id_fkey (first_name, last_name, email)
      )
    `)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error fetching jobs:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function getJobById(id: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("job_requests")
    .select(`
      *,
      timber_categories (*),
      customers:users!job_requests_customer_id_fkey (*),
      job_operators (
        *,
        users:users!job_operators_operator_id_fkey (*)
      )
    `)
    .eq("id", id)
    .single()

  if (error) {
    console.error("Error fetching job:", error)
    return { data: null, error }
  }

  return { data, error: null }
}

export async function createJob(jobData: any) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("job_requests")
    .insert(jobData)
    .select()
    .single()

  if (error) {
    console.error("Error creating job:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { data, error: null }
}

export async function updateJob(id: string, updates: any) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("job_requests")
    .update({
      ...updates,
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .select()
    .single()

  if (error) {
    console.error("Error updating job:", error)
    return { data: null, error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { data, error: null }
}

export async function deleteJob(id: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from("job_requests")
    .delete()
    .eq("id", id)

  if (error) {
    console.error("Error deleting job:", error)
    return { error }
  }

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { error: null }
}

export async function assignOperatorToJob(jobId: string, operatorId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("job_operators")
    .insert({
      job_id: jobId,
      operator_id: operatorId,
      status: "accepted"
    })
    .select()
    .single()

  if (error) {
    console.error("Error assigning operator:", error)
    return { data: null, error }
  }

  // Update job status
  await supabase
    .from("job_requests")
    .update({
      status: "in_progress",
      updated_at: new Date().toISOString()
    })
    .eq("id", jobId)

  revalidatePath("/admin")
  revalidatePath("/customer")
  revalidatePath("/operator")
  return { data, error: null }
}

