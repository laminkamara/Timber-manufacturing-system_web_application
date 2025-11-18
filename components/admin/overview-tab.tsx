"use client"

import { useEffect, useState, useMemo, memo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { createBrowserClient } from "@/lib/supabase/client"
import {
  Users,
  Briefcase,
  Shield,
  TrendingUp,
  CheckCircle,
  XCircle,
  AlertCircle,
  Clock,
  Activity,
  UserCheck,
  Trees,
} from "lucide-react"

interface OverviewTabProps {
  onApproveOperator: (id: string) => Promise<void>
  onDeclineOperator: (id: string) => Promise<void>
}

export const OverviewTab = memo(function OverviewTab({ onApproveOperator, onDeclineOperator }: OverviewTabProps) {
  const supabase = useMemo(() => createBrowserClient(), [])
  const [stats, setStats] = useState({
    totalOperators: 0,
    approvedOperators: 0,
    pendingOperators: 0,
    totalCustomers: 0,
    activeJobs: 0,
    pendingJobs: 0,
    completedJobs: 0,
    totalJobs: 0,
    activePermits: 0,
    totalPermits: 0,
  })
  const [pendingOperators, setPendingOperators] = useState<any[]>([])
  const [recentJobs, setRecentJobs] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    loadData()
    setupRealTimeSubscriptions()
  }, [])

  const setupRealTimeSubscriptions = () => {
    const channel = supabase
      .channel("overview_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "operator_profiles" }, loadData)
      .on("postgres_changes", { event: "*", schema: "public", table: "customer_profiles" }, loadData)
      .on("postgres_changes", { event: "*", schema: "public", table: "job_requests" }, loadData)
      .on("postgres_changes", { event: "*", schema: "public", table: "permits" }, loadData)
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }

  const loadData = async () => {
    setIsLoading(true)
    try {
      // Check authentication first
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
      if (authError) {
        console.error("❌ Auth error in OverviewTab:", authError)
      } else {
        console.log("✅ Authenticated user:", authUser?.id, authUser?.email)
      }

      // Load operators - try without users join first, then fetch users separately if needed
      const { data: operators, error: operatorsError } = await supabase
        .from("operator_profiles")
        .select(`
          *,
          users!inner (id, first_name, last_name, email, status, role)
        `)
        .order("created_at", { ascending: false })

      if (operatorsError) {
        console.error("❌ Error loading operators:", operatorsError)
        console.error("❌ Error details:", JSON.stringify(operatorsError, null, 2))
      } else {
        console.log("✅ Loaded operators:", operators?.length || 0)
      }

      const totalOperators = operators?.length || 0
      const approvedOperators = operators?.filter((o) => o.approved).length || 0
      const pendingOps = operators?.filter((o) => !o.approved) || []

      // Load customers
      const { data: customers, error: customersError } = await supabase
        .from("customer_profiles")
        .select("id")

      if (customersError) {
        console.error("❌ Error loading customers:", customersError)
        console.error("❌ Error details:", JSON.stringify(customersError, null, 2))
      } else {
        console.log("✅ Loaded customers:", customers?.length || 0)
      }

      // Load jobs
      const { data: jobs, error: jobsError } = await supabase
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

      if (jobsError) {
        console.error("❌ Error loading jobs:", jobsError)
        console.error("❌ Error details:", JSON.stringify(jobsError, null, 2))
      } else {
        console.log("✅ Loaded jobs:", jobs?.length || 0)
      }

      const activeJobs = jobs?.filter((j) => j.status === "in_progress").length || 0
      const pendingJobs = jobs?.filter((j) => j.status === "pending").length || 0
      const completedJobs = jobs?.filter((j) => j.status === "completed").length || 0

      // Load permits
      const { data: permits, error: permitsError } = await supabase
        .from("permits")
        .select("id, status")

      if (permitsError) {
        console.error("❌ Error loading permits:", permitsError)
        console.error("❌ Error details:", JSON.stringify(permitsError, null, 2))
      } else {
        console.log("✅ Loaded permits:", permits?.length || 0)
      }

      const activePermits = permits?.filter((p) => p.status === "active").length || 0

      setStats({
        totalOperators,
        approvedOperators,
        pendingOperators: pendingOps.length,
        totalCustomers: customers?.length || 0,
        activeJobs,
        pendingJobs,
        completedJobs,
        totalJobs: jobs?.length || 0,
        activePermits,
        totalPermits: permits?.length || 0,
      })

      setPendingOperators(pendingOps.slice(0, 5))
      setRecentJobs((jobs || []).slice(0, 5))
    } catch (error) {
      console.error("Error loading overview data:", error)
    } finally {
      setIsLoading(false)
    }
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
        <h1 className="text-3xl font-bold">Dashboard Overview</h1>
        <p className="text-muted-foreground">Welcome back! Here's your platform summary.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Operators</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalOperators}</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600 font-medium">{stats.approvedOperators}</span> approved
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Jobs</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeJobs}</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-blue-600 font-medium">{stats.pendingJobs}</span> pending approval
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Permits</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activePermits}</div>
            <p className="text-xs text-muted-foreground">{stats.totalPermits} total issued</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Completed Jobs</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.completedJobs}</div>
            <p className="text-xs text-muted-foreground">{stats.totalJobs} total jobs</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-4 lg:grid-cols-7">
        {/* Pending Approvals */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Pending Operator Approvals</CardTitle>
                <CardDescription>Review and approve new operator registrations</CardDescription>
              </div>
              {stats.pendingOperators > 0 && (
                <Badge variant="destructive" className="gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {stats.pendingOperators} Pending
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {pendingOperators.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <CheckCircle className="h-12 w-12 text-muted-foreground mb-2" />
                <p className="text-muted-foreground">No pending approvals</p>
                <p className="text-xs text-muted-foreground mt-1">All operator applications have been reviewed</p>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingOperators.map((operator) => {
                  const user = operator.users || {}
                  return (
                  <div key={operator.id} className="flex items-start gap-4 rounded-lg border p-4">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback>
                        {user.first_name?.[0] || 'O'}
                        {user.last_name?.[0] || ''}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-sm">
                          {user.first_name || ''} {user.last_name || ''}
                        </h4>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => onApproveOperator(operator.id)}>
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => onDeclineOperator(operator.id)}>
                            <XCircle className="h-3 w-3 mr-1" />
                            Decline
                          </Button>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">{user.email || 'No email'}</p>
                      <div className="flex flex-wrap gap-2 mt-2">
                        <Badge variant="secondary" className="text-xs">
                          {operator.years_of_experience}y exp
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          Le {operator.hourly_rate}/hr
                        </Badge>
                      </div>
                    </div>
                  </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest platform updates</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {stats.pendingOperators > 0 && (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-yellow-500/10">
                    <AlertCircle className="h-4 w-4 text-yellow-600" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium">
                      {stats.pendingOperators} new operator application{stats.pendingOperators > 1 ? "s" : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">Awaiting your approval</p>
                  </div>
                </div>
              )}

              {stats.activeJobs > 0 && (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/10">
                    <Activity className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium">
                      {stats.activeJobs} job{stats.activeJobs > 1 ? "s" : ""} in progress
                    </p>
                    <p className="text-xs text-muted-foreground">Currently active operations</p>
                  </div>
                </div>
              )}

              {stats.activePermits > 0 && (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-500/10">
                    <Shield className="h-4 w-4 text-green-600" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium">
                      {stats.activePermits} active permit{stats.activePermits > 1 ? "s" : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">Valid work permits</p>
                  </div>
                </div>
              )}

              {stats.completedJobs > 0 && (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-purple-500/10">
                    <CheckCircle className="h-4 w-4 text-purple-600" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium">
                      {stats.completedJobs} completed job{stats.completedJobs > 1 ? "s" : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">Successfully finished</p>
                  </div>
                </div>
              )}

              {stats.approvedOperators > 0 && (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-500/10">
                    <UserCheck className="h-4 w-4 text-teal-600" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium">
                      {stats.approvedOperators} approved operator{stats.approvedOperators > 1 ? "s" : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">Active on platform</p>
                  </div>
                </div>
              )}

              {stats.pendingOperators === 0 &&
                stats.activeJobs === 0 &&
                stats.activePermits === 0 &&
                stats.completedJobs === 0 && (
                  <div className="flex flex-col items-center justify-center py-4 text-center">
                    <Clock className="h-8 w-8 text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">No recent activity</p>
                  </div>
                )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Jobs */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Recent Jobs</CardTitle>
              <CardDescription>Latest job requests on the platform</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {recentJobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Briefcase className="h-12 w-12 text-muted-foreground mb-2" />
              <p className="text-muted-foreground">No jobs yet</p>
              <p className="text-xs text-muted-foreground mt-1">Jobs will appear here once customers start posting</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentJobs.map((job) => (
                <div key={job.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-medium text-sm">{job.timber_categories?.name}</h4>
                      <Badge
                        variant={
                          job.status === "completed"
                            ? "default"
                            : job.status === "in_progress"
                              ? "secondary"
                              : "outline"
                        }
                        className="text-xs"
                      >
                        {job.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{job.location}</p>
                    {job.job_operators && job.job_operators.length > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Operator: {job.job_operators[0].users?.first_name} {job.job_operators[0].users?.last_name}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-sm">Le {job.budget?.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(job.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
})
