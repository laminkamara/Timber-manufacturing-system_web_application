"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { createBrowserClient } from "@/lib/supabase/client"
import { Shield, Trash2, Trees, Eye } from "lucide-react"

interface Job {
  id: string
  customer_id: string
  operator_id: string | null
  timber_category_id: string
  location: string
  description: string
  start_date: string
  end_date: string
  budget: number
  status: string
  created_at: string
  customers: {
    first_name: string
    last_name: string
    email: string
  }
  operators: {
    first_name: string
    last_name: string
    email: string
  } | null
  timber_categories: {
    name: string
  }
}

export function JobsTab() {
  const supabase = createBrowserClient()
  const [jobs, setJobs] = useState<Job[]>([])
  const [permits, setPermits] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [viewJob, setViewJob] = useState<Job | null>(null)
  const [issuePermitJob, setIssuePermitJob] = useState<Job | null>(null)

  useEffect(() => {
    loadJobs()
    loadPermits()
    setupRealTimeSubscription()
  }, [])

  const setupRealTimeSubscription = () => {
    const channel = supabase
      .channel("jobs_tab_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "job_requests" }, () => {
        loadJobs()
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "permits" }, () => {
        loadPermits()
      })
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }

  const loadJobs = async () => {
    setIsLoading(true)
    try {
      // Check authentication
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
      if (authError) {
        console.error("❌ Auth error in JobsTab:", authError)
      } else {
        console.log("✅ Authenticated user:", authUser?.id, authUser?.email)
      }

      const { data, error } = await supabase
        .from("job_requests")
        .select(`
          *,
          customers:users!job_requests_customer_id_fkey (first_name, last_name, email),
          timber_categories (name),
          job_operators (
            operator_id,
            status,
            users:users!job_operators_operator_id_fkey (first_name, last_name, email)
          )
        `)
        .order("created_at", { ascending: false })

      if (error) {
        console.error("❌ Error loading jobs:", error)
        console.error("❌ Error details:", JSON.stringify(error, null, 2))
        throw error
      }
      console.log("✅ Loaded jobs:", data?.length || 0)
      setJobs(data || [])
    } catch (error) {
      console.error("❌ Error loading jobs:", error)
      alert(`Failed to load jobs: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const loadPermits = async () => {
    try {
      const { data, error } = await supabase.from("permits").select("*")
      if (error) throw error
      setPermits(data || [])
    } catch (error) {
      console.error("Error loading permits:", error)
    }
  }

  const handleDeleteJob = async (id: string) => {
    if (!confirm("Are you sure you want to delete this job? This action cannot be undone.")) {
      return
    }

    try {
      const { error } = await supabase.from("job_requests").delete().eq("id", id)
      if (error) throw error
      loadJobs()
    } catch (error) {
      console.error("Error deleting job:", error)
      alert("Failed to delete job")
    }
  }

  const handleIssuePermit = async () => {
    if (!issuePermitJob) {
      alert("No job selected")
      return
    }

    // Get the first assigned operator
    const assignedOperator = issuePermitJob.job_operators?.find((jo: any) => jo.status === "accepted")
    if (!assignedOperator) {
      alert("No operator assigned to this job")
      return
    }

    try {
      const permitNumber = `TMS-${Date.now().toString().slice(-8)}`
      const digitalStamp = `DS-${Date.now().toString(36).toUpperCase()}`

      const { data: userData } = await supabase.auth.getUser()
      const adminId = userData?.user?.id || ""

      const { error } = await supabase.from("permits").insert({
        job_id: issuePermitJob.id,
        operator_id: assignedOperator.operator_id,
        customer_id: issuePermitJob.customer_id,
        issued_by: adminId,
        permit_number: permitNumber,
        digital_stamp: digitalStamp,
        location: issuePermitJob.location,
        status: "active",
        expiry_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      })

      if (error) throw error

      await supabase.from("notifications").insert({
        user_id: assignedOperator.operator_id,
        title: "Permit Issued",
        message: `Your operation permit ${permitNumber} has been issued for ${issuePermitJob.timber_categories?.name || 'the job'}.`,
        type: "success",
      }).catch(err => console.error("Failed to create notification:", err))

      setIssuePermitJob(null)
      loadPermits()
    } catch (error) {
      console.error("Error issuing permit:", error)
      alert("Failed to issue permit")
    }
  }

  const hasPermit = (jobId: string) => {
    return permits.some((p) => p.job_id === jobId)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Trees className="h-12 w-12 animate-pulse text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Jobs Management</h1>
        <p className="text-muted-foreground">Manage all job requests and assignments</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Jobs ({jobs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timber Type</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Operator</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Budget</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No jobs found
                  </TableCell>
                </TableRow>
              ) : (
                jobs.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell className="font-medium">{job.timber_categories?.name || 'N/A'}</TableCell>
                    <TableCell>
                      {job.customers.first_name} {job.customers.last_name}
                    </TableCell>
                    <TableCell>
                      {job.job_operators && job.job_operators.length > 0 && job.job_operators[0].users
                        ? `${job.job_operators[0].users.first_name || ''} ${job.job_operators[0].users.last_name || ''}`.trim() || "-"
                        : "-"}
                    </TableCell>
                    <TableCell>{job.location}</TableCell>
                    <TableCell>Le {job.budget.toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          job.status === "completed"
                            ? "default"
                            : job.status === "in_progress"
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {job.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => setViewJob(job)}>
                          <Eye className="h-3 w-3" />
                        </Button>
                        {job.status === "approved" && !hasPermit(job.id) && job.job_operators && job.job_operators.length > 0 && (
                          <Button size="sm" onClick={() => setIssuePermitJob(job)}>
                            <Shield className="h-3 w-3 mr-1" />
                            Issue Permit
                          </Button>
                        )}
                        <Button size="sm" variant="destructive" onClick={() => handleDeleteJob(job.id)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* View Job Dialog */}
      <Dialog open={!!viewJob} onOpenChange={(open) => !open && setViewJob(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Job Details</DialogTitle>
            <DialogDescription>Complete job information</DialogDescription>
          </DialogHeader>
          {viewJob && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Timber Category</Label>
                  <p className="text-sm mt-1">{viewJob.timber_categories?.name || 'N/A'}</p>
                </div>
                <div>
                  <Label>Customer</Label>
                  <p className="text-sm mt-1">
                    {viewJob.customers.first_name} {viewJob.customers.last_name}
                  </p>
                </div>
                <div>
                  <Label>Operator</Label>
                  <p className="text-sm mt-1">
                    {viewJob.job_operators && viewJob.job_operators.length > 0 && viewJob.job_operators[0].users
                      ? `${viewJob.job_operators[0].users.first_name || ''} ${viewJob.job_operators[0].users.last_name || ''}`.trim() || "Not assigned"
                      : "Not assigned"}
                  </p>
                </div>
                <div>
                  <Label>Location</Label>
                  <p className="text-sm mt-1">{viewJob.location}</p>
                </div>
                <div>
                  <Label>Start Date</Label>
                  <p className="text-sm mt-1">{new Date(viewJob.start_date).toLocaleDateString()}</p>
                </div>
                <div>
                  <Label>End Date</Label>
                  <p className="text-sm mt-1">{new Date(viewJob.end_date).toLocaleDateString()}</p>
                </div>
                <div>
                  <Label>Budget</Label>
                  <p className="text-sm mt-1">Le {viewJob.budget.toLocaleString()}</p>
                </div>
                <div>
                  <Label>Status</Label>
                  <Badge>{viewJob.status}</Badge>
                </div>
                <div className="col-span-2">
                  <Label>Description</Label>
                  <p className="text-sm mt-1">{viewJob.description}</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setViewJob(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Issue Permit Dialog */}
      <Dialog open={!!issuePermitJob} onOpenChange={(open) => !open && setIssuePermitJob(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue Permit</DialogTitle>
            <DialogDescription>Issue an operation permit for this job</DialogDescription>
          </DialogHeader>
          {issuePermitJob && (
            <div className="space-y-3">
              <div>
                <Label>Job</Label>
                <p className="text-sm mt-1">{issuePermitJob.timber_categories?.name || 'N/A'}</p>
              </div>
              <div>
                <Label>Location</Label>
                <p className="text-sm mt-1">{issuePermitJob.location}</p>
              </div>
              <div>
                <Label>Operator</Label>
                <p className="text-sm mt-1">
                  {issuePermitJob.job_operators && issuePermitJob.job_operators.length > 0 && issuePermitJob.job_operators[0].users
                    ? `${issuePermitJob.job_operators[0].users.first_name || ''} ${issuePermitJob.job_operators[0].users.last_name || ''}`.trim() || "Not assigned"
                    : "Not assigned"}
                </p>
              </div>
              <div>
                <Label>Customer</Label>
                <p className="text-sm mt-1">
                  {issuePermitJob.customers.first_name} {issuePermitJob.customers.last_name}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIssuePermitJob(null)}>
              Cancel
            </Button>
            <Button onClick={handleIssuePermit}>Issue Permit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
