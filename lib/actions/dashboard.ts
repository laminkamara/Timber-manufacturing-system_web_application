"use server"

import { createClient } from "@/lib/supabase/server"

export async function getDashboardStats() {
  const supabase = await createClient()
  
  try {
    // Get operators
    const { data: operators } = await supabase
      .from("operator_profiles")
      .select("id, approved")

    // Get customers
    const { data: customers } = await supabase
      .from("customer_profiles")
      .select("id")

    // Get jobs
    const { data: jobs } = await supabase
      .from("job_requests")
      .select("id, status")

    // Get permits
    const { data: permits } = await supabase
      .from("permits")
      .select("id, status")

    const totalOperators = operators?.length || 0
    const approvedOperators = operators?.filter((o) => o.approved).length || 0
    const pendingOperators = operators?.filter((o) => !o.approved).length || 0
    const totalCustomers = customers?.length || 0
    const totalJobs = jobs?.length || 0
    const activeJobs = jobs?.filter((j) => j.status === "in_progress").length || 0
    const pendingJobs = jobs?.filter((j) => j.status === "pending").length || 0
    const completedJobs = jobs?.filter((j) => j.status === "completed").length || 0
    const totalPermits = permits?.length || 0
    const activePermits = permits?.filter((p) => p.status === "active").length || 0

    return {
      totalOperators,
      approvedOperators,
      pendingOperators,
      totalCustomers,
      totalJobs,
      activeJobs,
      pendingJobs,
      completedJobs,
      totalPermits,
      activePermits,
    }
  } catch (error) {
    console.error("Error fetching dashboard stats:", error)
    return {
      totalOperators: 0,
      approvedOperators: 0,
      pendingOperators: 0,
      totalCustomers: 0,
      totalJobs: 0,
      activeJobs: 0,
      pendingJobs: 0,
      completedJobs: 0,
      totalPermits: 0,
      activePermits: 0,
    }
  }
}

export async function getPendingOperators() {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("operator_profiles")
    .select(`
      *,
      users (*)
    `)
    .eq("approved", false)
    .order("created_at", { ascending: false })
    .limit(5)

  if (error) {
    console.error("Error fetching pending operators:", error)
    return { data: [], error }
  }

  return { data: data || [], error: null }
}

export async function getRecentJobs() {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from("job_requests")
    .select(`
      *,
      timber_categories (name),
      customers:users!job_requests_customer_id_fkey (first_name, last_name),
      job_operators (
        operator_id,
        status,
        users:users!job_operators_operator_id_fkey (first_name, last_name)
      )
    `)
    .order("created_at", { ascending: false })
    .limit(5)

  if (error) {
    console.error("Error fetching recent jobs:", error)
    return { data: [], error }
  }

  return { data: data || [], error: null }
}

