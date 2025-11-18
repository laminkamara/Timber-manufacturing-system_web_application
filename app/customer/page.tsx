"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { createBrowserClient } from "@/lib/supabase/client"
import { Search, Star, Trees, DollarSign, Briefcase, Calendar, CheckCircle, XCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { AppLayout } from "@/components/app-layout"
import { CreateJobDialog } from "@/components/create-job-dialog"
import { subscribeToJobs, subscribeToNotifications, unsubscribe } from "@/lib/realtime"

export default function CustomerDashboard() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const supabase = createBrowserClient()

  const [customer, setCustomer] = useState<any | null>(null)
  const [operators, setOperators] = useState<any[]>([])
  const [jobs, setJobs] = useState<any[]>([])
  const [timberCategories, setTimberCategories] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [isCreateJobOpen, setIsCreateJobOpen] = useState(false)
  const [selectedOperator, setSelectedOperator] = useState<any | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!user || user.role !== "customer") {
      router.push("/login")
      return
    }

    loadData()

    // Subscribe to real-time updates
    const jobsChannel = subscribeToJobs((payload) => {
      if (payload.eventType === "INSERT" && payload.new.customer_id === user.id) {
        loadData() // Reload when new job is created
      } else if (payload.eventType === "UPDATE") {
        setJobs((prev) =>
          prev.map((job) => (job.id === payload.new.id ? { ...job, ...payload.new } : job))
        )
      }
    }, `customer_id=eq.${user.id}`)

    const notificationsChannel = subscribeToNotifications(user.id, () => {
      // Notification center handles this
    })

    return () => {
      unsubscribe(jobsChannel)
      unsubscribe(notificationsChannel)
    }
  }, [user, router])

  const loadData = async () => {
    try {
      setIsLoading(true)

      const { data: customerData, error: customerError } = await supabase
        .from("users")
        .select(`
          *,
          customer_profiles (company_name, business_type)
        `)
        .eq("id", user?.id)
        .single()

      if (customerError) throw customerError

      setCustomer({
        id: customerData.id,
        name: `${customerData.first_name} ${customerData.last_name}`,
        email: customerData.email,
        company: customerData.customer_profiles?.company_name || "",
        businessType: customerData.customer_profiles?.business_type || "",
      })

      const { data: operatorsData, error: operatorsError } = await supabase
        .from("operator_profiles")
        .select(`
          *,
          users!inner (
            id,
            email,
            first_name,
            last_name,
            location,
            status
          )
        `)
        .eq("approved", true)

      if (operatorsError) throw operatorsError

      const formattedOperators = (operatorsData || []).map((op: any) => ({
        id: op.id,
        name: `${op.users.first_name} ${op.users.last_name}`,
        email: op.users.email,
        location: op.users.location || "Not specified",
        specialization: op.specialization || [],
        machines: op.machines || [],
        hourlyRate: Number(op.hourly_rate) || 0,
        rating: Number(op.rating) || 0,
        totalJobs: op.total_jobs_completed || 0,
        availability: op.operator_status || "available",
        bio: op.users.bio || "No bio provided",
      }))

      setOperators(formattedOperators)

      const { data: jobsData, error: jobsError } = await supabase
        .from("job_requests")
        .select(`
          *,
          timber_categories (name),
          job_operators (
            operator_id,
            status,
            users:users!job_operators_operator_id_fkey (first_name, last_name, email)
          )
        `)
        .eq("customer_id", user?.id)
        .order("created_at", { ascending: false })

      if (jobsError) throw jobsError
      setJobs(jobsData || [])

      const { data: categoriesData, error: categoriesError } = await supabase
        .from("timber_categories")
        .select("*")
        .order("name")

      if (categoriesError) throw categoriesError
      setTimberCategories(categoriesData || [])
    } catch (error) {
      console.error("[v0] Error loading customer data:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const filteredOperators = operators.filter((op) => {
    const matchesSearch =
      op.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      op.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (op.specialization || []).some((spec: string) => spec.toLowerCase().includes(searchQuery.toLowerCase()))

    const matchesCategory = selectedCategory === "all" || (op.specialization || []).includes(selectedCategory)

    return matchesSearch && matchesCategory
  })

  const pendingJobs = jobs.filter((job) => job.status === "pending")
  const activeJobs = jobs.filter((job) => job.status === "approved" || job.status === "in_progress")
  const completedJobs = jobs.filter((job) => job.status === "completed")

  if (!user || user.role !== "customer") {
    return null
  }

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="text-center">
            <Trees className="mx-auto h-12 w-12 animate-pulse text-primary" />
            <p className="mt-4 text-muted-foreground">Loading dashboard...</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Jobs</CardTitle>
              <Briefcase className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{jobs.length}</div>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
              <XCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{pendingJobs.length}</div>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Active</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{activeJobs.length}</div>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{completedJobs.length}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="operators" className="space-y-4">
          <TabsList>
            <TabsTrigger value="operators">Find Operators</TabsTrigger>
            <TabsTrigger value="jobs">My Jobs</TabsTrigger>
          </TabsList>

          <TabsContent value="operators" className="space-y-4">
            <Card className="border-border bg-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Browse Operators</CardTitle>
                    <CardDescription>Search and hire qualified timber operators</CardDescription>
                  </div>
                  <Button onClick={() => setIsCreateJobOpen(true)} className="gap-2">
                    <Briefcase className="h-4 w-4" />
                    Post Job
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search by name, location, or specialization..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-background pl-10"
                    />
                  </div>
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger className="w-48 bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {timberCategories.map((cat: any) => (
                        <SelectItem key={cat.id} value={cat.name}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {filteredOperators.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">No operators found</div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {filteredOperators.map((operator: any) => (
                      <div key={operator.id} className="rounded-lg border border-border bg-background p-4">
                        <div className="mb-3 flex items-start gap-4">
                          <Avatar className="h-12 w-12">
                            <AvatarFallback>
                              {operator.name
                                .split(" ")
                                .map((n: string) => n[0])
                                .join("")}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1">
                            <div className="mb-1 flex items-start justify-between">
                              <div>
                                <h3 className="font-semibold">{operator.name}</h3>
                                <p className="text-sm text-muted-foreground">{operator.location}</p>
                              </div>
                              <div className="flex items-center gap-1 text-sm font-semibold">
                                <Star className="h-4 w-4 fill-primary text-primary" />
                                {operator.rating.toFixed(1)}
                              </div>
                            </div>
                            <Badge
                              variant={
                                operator.availability === "available"
                                  ? "default"
                                  : operator.availability === "busy"
                                    ? "secondary"
                                    : "outline"
                              }
                              className="mb-2"
                            >
                              {operator.availability}
                            </Badge>
                          </div>
                        </div>

                        <div className="mb-3 flex flex-wrap gap-1">
                          {(operator.specialization || []).map((spec: string) => (
                            <Badge key={spec} variant="secondary" className="text-xs">
                              {spec}
                            </Badge>
                          ))}
                        </div>

                        <p className="mb-3 text-sm leading-relaxed text-muted-foreground">{operator.bio}</p>

                        <div className="mb-3 flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <DollarSign className="h-4 w-4 text-muted-foreground" />
                            <span>Le {operator.hourlyRate}/hr</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Briefcase className="h-4 w-4 text-muted-foreground" />
                            <span>{operator.totalJobs} jobs</span>
                          </div>
                        </div>

                        <Button
                          size="sm"
                          className="w-full"
                          onClick={() => {
                            setSelectedOperator(operator)
                            setIsCreateJobOpen(true)
                          }}
                        >
                          Hire Operator
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="jobs" className="space-y-4">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle>My Job Requests</CardTitle>
                <CardDescription>Manage your job requests and track progress</CardDescription>
              </CardHeader>
              <CardContent>
                {jobs.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">No jobs yet</div>
                ) : (
                  <div className="space-y-4">
                    {jobs.map((job: any) => {
                      const operatorId = job.job_operators && job.job_operators.length > 0 ? job.job_operators[0].operator_id : null
                      const operator = operatorId ? operators.find((op: any) => op.id === operatorId) : null
                      return (
                        <div key={job.id} className="rounded-lg border border-border bg-background p-4">
                          <div className="mb-2 flex items-start justify-between">
                            <div>
                              <h3 className="font-semibold">{job.timber_categories?.name}</h3>
                              <p className="text-sm text-muted-foreground">{job.location}</p>
                            </div>
                            <Badge
                              variant={
                                job.status === "completed"
                                  ? "default"
                                  : job.status === "accepted" || job.status === "in-progress"
                                    ? "secondary"
                                    : "outline"
                              }
                            >
                              {job.status}
                            </Badge>
                          </div>
                          <p className="mb-2 text-sm leading-relaxed">{job.description}</p>
                          <div className="mb-2 flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">
                              {operator ? `Operator: ${operator.name}` : "Waiting for operator"}
                            </span>
                            <span className="font-medium">Le {job.budget.toLocaleString()}</span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(job.start_date).toLocaleDateString()} -{" "}
                            {new Date(job.end_date).toLocaleDateString()}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Create Job Dialog */}
        <CreateJobDialog
          open={isCreateJobOpen}
          onOpenChange={setIsCreateJobOpen}
          timberCategories={timberCategories}
          selectedOperator={selectedOperator}
          onSuccess={loadData}
          customerId={user?.id || ""}
        />
      </div>
    </AppLayout>
  )
}
