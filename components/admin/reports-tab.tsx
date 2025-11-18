"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { createBrowserClient } from "@/lib/supabase/client"
import { Download, FileText, Users, Briefcase, CheckCircle, TrendingUp, Clock, Activity } from "lucide-react"

interface ReportStats {
  totalUsers: number
  totalOperators: number
  approvedOperators: number
  totalCustomers: number
  activeCustomers: number
  totalJobs: number
  pendingJobs: number
  acceptedJobs: number
  completedJobs: number
  totalPermits: number
  activePermits: number
  revokedPermits: number
  totalRevenue: number
  averageJobValue: number
  operatorUtilizationRate: number
  jobCompletionRate: number
}

interface ActivityLog {
  id: string
  type: string
  description: string
  timestamp: string
  user: string
}

export function ReportsTab() {
  const supabase = createBrowserClient()
  const [stats, setStats] = useState<ReportStats | null>(null)
  const [activityLog, setActivityLog] = useState<ActivityLog[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    loadReportData()
    setupRealTimeSubscription()
  }, [])

  const setupRealTimeSubscription = () => {
    const tables = ["users", "operator_profiles", "customer_profiles", "job_requests", "permits"]

    const channels = tables.map((table) =>
      supabase.channel(`reports_${table}_changes`).on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: table,
        },
        () => {
          loadReportData()
        }
      )
    )

    channels.forEach((channel) => channel.subscribe())

    return () => {
      channels.forEach((channel) => channel.unsubscribe())
    }
  }

  const loadReportData = async () => {
    setIsLoading(true)
    try {
      // Load all data
      const [usersRes, operatorsRes, customersRes, jobsRes, permitsRes, jobOperatorsRes] = await Promise.all([
        supabase.from("users").select("*"),
        supabase.from("operator_profiles").select("*"),
        supabase.from("customer_profiles").select("*"),
        supabase.from("job_requests").select("*"),
        supabase.from("permits").select("*"),
        supabase.from("job_operators").select("job_id, operator_id"),
      ])

      const users = usersRes.data || []
      const operators = operatorsRes.data || []
      const customers = customersRes.data || []
      const jobs = jobsRes.data || []
      const permits = permitsRes.data || []
      const jobOperators = jobOperatorsRes.data || []

      // Calculate statistics
      const completedJobs = jobs.filter((j) => j.status === "completed")
      const totalRevenue = completedJobs.reduce((sum, job) => sum + (Number(job.budget) || 0), 0)
      const approvedOperators = operators.filter((o) => o.approved).length
      const activeCustomers = users.filter((u) => u.role === "customer" && u.status === "active").length
      const jobsWithOperators = new Set(jobOperators.map((jo) => jo.job_id)).size

      const reportStats: ReportStats = {
        totalUsers: users.length,
        totalOperators: operators.length,
        approvedOperators: approvedOperators,
        totalCustomers: customers.length,
        activeCustomers: activeCustomers,
        totalJobs: jobs.length,
        pendingJobs: jobs.filter((j) => j.status === "pending").length,
        acceptedJobs: jobs.filter((j) => j.status === "approved").length,
        completedJobs: completedJobs.length,
        totalPermits: permits.length,
        activePermits: permits.filter((p) => p.status === "active").length,
        revokedPermits: permits.filter((p) => p.status === "revoked").length,
        totalRevenue: totalRevenue,
        averageJobValue: jobs.length > 0 ? totalRevenue / jobs.length : 0,
        operatorUtilizationRate:
          approvedOperators > 0 ? (jobsWithOperators / approvedOperators) * 100 : 0,
        jobCompletionRate: jobs.length > 0 ? (completedJobs.length / jobs.length) * 100 : 0,
      }

      setStats(reportStats)

      // Generate activity log
      const activities: ActivityLog[] = []

      // Recent job activities - need to load timber category names
      const jobIds = jobs.slice(0, 10).map((j) => j.id)
      const { data: timberCategories } = await supabase
        .from("timber_categories")
        .select("id, name")
      
      const timberMap = new Map(timberCategories?.map((tc) => [tc.id, tc.name]) || [])
      
      jobs.slice(0, 10).forEach((job) => {
        const timberName = timberMap.get(job.timber_category_id) || job.timber_category_id || 'N/A'
        activities.push({
          id: `job-${job.id}`,
          type: "job",
          description: `Job ${job.status}: ${timberName}`,
          timestamp: job.created_at,
          user: "Customer",
        })
      })

      // Recent permit activities
      permits.slice(0, 10).forEach((permit) => {
        activities.push({
          id: `permit-${permit.id}`,
          type: "permit",
          description: `Permit ${permit.status}: ${permit.permit_number}`,
          timestamp: permit.issue_date,
          user: "Admin",
        })
      })

      // Recent operator approvals
      operators
        .filter((o) => o.approved)
        .slice(0, 10)
        .forEach((operator) => {
          activities.push({
            id: `operator-${operator.id}`,
            type: "operator",
            description: "Operator approved",
            timestamp: operator.created_at,
            user: "Admin",
          })
        })

      // Sort by timestamp
      activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

      setActivityLog(activities.slice(0, 20))
    } catch (error) {
      console.error("Error loading report data:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDownloadCSV = () => {
    if (!stats) return

    const csvData = [
      ["Timber Manufacturing System - Report"],
      ["Generated", new Date().toLocaleString()],
      [],
      ["Category", "Metric", "Value"],
      ["Users", "Total Users", stats.totalUsers],
      ["Users", "Total Operators", stats.totalOperators],
      ["Users", "Approved Operators", stats.approvedOperators],
      ["Users", "Total Customers", stats.totalCustomers],
      ["Users", "Active Customers", stats.activeCustomers],
      [],
      ["Jobs", "Total Jobs", stats.totalJobs],
      ["Jobs", "Pending Jobs", stats.pendingJobs],
      ["Jobs", "Accepted Jobs", stats.acceptedJobs],
      ["Jobs", "Completed Jobs", stats.completedJobs],
      ["Jobs", "Job Completion Rate", `${stats.jobCompletionRate.toFixed(2)}%`],
      [],
      ["Permits", "Total Permits", stats.totalPermits],
      ["Permits", "Active Permits", stats.activePermits],
      ["Permits", "Revoked Permits", stats.revokedPermits],
      [],
      ["Revenue", "Total Revenue", `Le ${stats.totalRevenue.toLocaleString()}`],
      ["Revenue", "Average Job Value", `Le ${stats.averageJobValue.toFixed(2)}`],
      [],
      ["Performance", "Operator Utilization Rate", `${stats.operatorUtilizationRate.toFixed(2)}%`],
    ]

    const csvContent = csvData.map((row) => row.join(",")).join("\n")
    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `timber-system-report-${new Date().toISOString().split("T")[0]}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(url)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <FileText className="h-12 w-12 animate-pulse text-primary" />
      </div>
    )
  }

  if (!stats) {
    return <div>Failed to load report data</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Reports & Analytics</h1>
          <p className="text-muted-foreground">System-wide statistics and activity logs</p>
        </div>
        <Button onClick={handleDownloadCSV}>
          <Download className="h-4 w-4 mr-2" />
          Download CSV Report
        </Button>
      </div>

      {/* Main Statistics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalUsers}</div>
            <p className="text-xs text-muted-foreground">
              {stats.totalOperators} operators, {stats.totalCustomers} customers
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Job Completion</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.jobCompletionRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">{stats.completedJobs} of {stats.totalJobs} jobs</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Operators</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.operatorUtilizationRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">
              {stats.approvedOperators} approved operators
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Le {stats.totalRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Avg: Le {stats.averageJobValue.toFixed(0)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Statistics */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>User Statistics</CardTitle>
            <CardDescription>Breakdown of users by role and status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm">Total Operators</span>
              <Badge>{stats.totalOperators}</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Approved Operators</span>
              <Badge variant="default">{stats.approvedOperators}</Badge>
            </div>
            <Separator />
            <div className="flex justify-between items-center">
              <span className="text-sm">Total Customers</span>
              <Badge>{stats.totalCustomers}</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Active Customers</span>
              <Badge variant="default">{stats.activeCustomers}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Job Statistics</CardTitle>
            <CardDescription>Job requests by status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm">Pending Jobs</span>
              <Badge variant="secondary">{stats.pendingJobs}</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Accepted Jobs</span>
              <Badge variant="default">{stats.acceptedJobs}</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Completed Jobs</span>
              <Badge variant="outline">{stats.completedJobs}</Badge>
            </div>
            <Separator />
            <div className="flex justify-between items-center">
              <span className="text-sm">Total Jobs</span>
              <Badge>{stats.totalJobs}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Permit Statistics</CardTitle>
            <CardDescription>Permits issued and their status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm">Active Permits</span>
              <Badge variant="default">{stats.activePermits}</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Revoked Permits</span>
              <Badge variant="destructive">{stats.revokedPermits}</Badge>
            </div>
            <Separator />
            <div className="flex justify-between items-center">
              <span className="text-sm">Total Permits</span>
              <Badge>{stats.totalPermits}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue Statistics</CardTitle>
            <CardDescription>Financial overview from completed jobs</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm">Total Revenue</span>
              <Badge variant="default">Le {stats.totalRevenue.toLocaleString()}</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Average Job Value</span>
              <Badge variant="outline">Le {stats.averageJobValue.toFixed(2)}</Badge>
            </div>
            <Separator />
            <div className="flex justify-between items-center">
              <span className="text-sm">Completed Jobs</span>
              <Badge>{stats.completedJobs}</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Activity Log */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            <CardTitle>Recent Activity</CardTitle>
          </div>
          <CardDescription>Latest system activities and changes</CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[400px]">
            <div className="space-y-3">
              {activityLog.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No activity recorded</p>
              ) : (
                activityLog.map((activity) => (
                  <div key={activity.id} className="flex items-start gap-3 p-3 rounded-lg hover:bg-accent/50">
                    <div
                      className={`h-2 w-2 rounded-full mt-2 ${
                        activity.type === "job"
                          ? "bg-blue-500"
                          : activity.type === "permit"
                          ? "bg-green-500"
                          : "bg-purple-500"
                      }`}
                    />
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-medium">{activity.description}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {new Date(activity.timestamp).toLocaleString()}
                        <span>•</span>
                        <span>{activity.user}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  )
}
