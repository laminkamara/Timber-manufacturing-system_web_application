"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { createBrowserClient } from "@/lib/supabase/client"
import {
  Briefcase,
  Clock,
  DollarSign,
  MapPin,
  Calendar,
  CheckCircle,
  XCircle,
  AlertCircle,
  FileText,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { AppLayout } from "@/components/app-layout"
import { subscribeToJobs, unsubscribe } from "@/lib/realtime"
import { format } from "date-fns"
import { useToast } from "@/hooks/use-toast"

export default function OperatorJobsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const [availableJobs, setAvailableJobs] = useState<any[]>([])
  const [activeJobs, setActiveJobs] = useState<any[]>([])
  const [completedJobs, setCompletedJobs] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!user || user.role !== "operator") {
      router.push("/login")
      return
    }

    loadJobs()

    // Subscribe to real-time job updates
    const jobsChannel = subscribeToJobs(() => {
      loadJobs()
    })

    return () => {
      unsubscribe(jobsChannel)
    }
  }, [user, router])

  const loadJobs = async () => {
    try {
      setIsLoading(true)

      // Get available jobs (pending and not assigned)
      const { data: available, error: availableError } = await supabase
        .from("job_requests")
        .select(`
          *,
          customers:users!job_requests_customer_id_fkey (
            first_name,
            last_name,
            location
          ),
          timber_categories (name)
        `)
        .eq("status", "pending")
        .order("created_at", { ascending: false })

      if (availableError) throw availableError

      // Get operator's jobs through job_operators
      const { data: operatorJobs, error: operatorError } = await supabase
        .from("job_operators")
        .select(`
          *,
          job_requests (
            *,
            customers:users!job_requests_customer_id_fkey (
              first_name,
              last_name,
              location
            ),
            timber_categories (name)
          )
        `)
        .eq("operator_id", user?.id)

      if (operatorError) throw operatorError

      // Separate active and completed jobs
      const active = operatorJobs
        .filter((jo) => jo.status === "accepted" && ["in_progress", "approved"].includes(jo.job_requests?.status))
        .map((jo) => jo.job_requests)
        .filter(Boolean)

      const completed = operatorJobs
        .filter((jo) => ["completed", "cancelled"].includes(jo.job_requests?.status))
        .map((jo) => jo.job_requests)
        .filter(Boolean)

      setAvailableJobs(available || [])
      setActiveJobs(active)
      setCompletedJobs(completed)
    } catch (error: any) {
      console.error("Error loading jobs:", error)
      toast({
        title: "Error",
        description: "Failed to load jobs",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleAcceptJob = async (jobId: string) => {
    try {
      // Add operator to job
      const { error: insertError } = await supabase.from("job_operators").insert({
        job_id: jobId,
        operator_id: user?.id,
        status: "accepted",
      })

      if (insertError) throw insertError

      // Update job status
      const { error: updateError } = await supabase
        .from("job_requests")
        .update({ status: "in_progress" })
        .eq("id", jobId)

      if (updateError) throw updateError

      toast({
        title: "Success",
        description: "Job accepted successfully",
      })

      loadJobs()
    } catch (error: any) {
      console.error("Error accepting job:", error)
      toast({
        title: "Error",
        description: "Failed to accept job",
        variant: "destructive",
      })
    }
  }

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { variant: any; icon: any }> = {
      pending: { variant: "secondary", icon: <Clock className="h-3 w-3" /> },
      in_progress: { variant: "default", icon: <AlertCircle className="h-3 w-3" /> },
      completed: { variant: "default", icon: <CheckCircle className="h-3 w-3" /> },
      cancelled: { variant: "destructive", icon: <XCircle className="h-3 w-3" /> },
    }

    const config = statusConfig[status] || statusConfig.pending

    return (
      <Badge variant={config.variant} className="gap-1">
        {config.icon}
        {status.replace("_", " ")}
      </Badge>
    )
  }

  const JobCard = ({ job, showAcceptButton = false }: { job: any; showAcceptButton?: boolean }) => (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-xl mb-2">{job.title}</CardTitle>
            <CardDescription className="flex items-center gap-2 text-base">
              <span className="font-medium text-foreground">
                {job.customers?.first_name} {job.customers?.last_name}
              </span>
            </CardDescription>
          </div>
          {getStatusBadge(job.status)}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground line-clamp-2">{job.description}</p>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2 text-sm">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            <span className="truncate">{job.location}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Briefcase className="h-4 w-4 text-muted-foreground" />
            <span>{job.timber_categories?.name || "N/A"}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <DollarSign className="h-4 w-4 text-green-600" />
            <span className="font-semibold text-green-600">Le {job.budget?.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span>{job.start_date ? format(new Date(job.start_date), "MMM dd, yyyy") : "TBD"}</span>
          </div>
        </div>

        {job.requirements && (
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground mb-1">Requirements:</p>
            <p className="text-sm">{job.requirements}</p>
          </div>
        )}

        {showAcceptButton && (
          <Button className="w-full" onClick={() => handleAcceptJob(job.id)}>
            <CheckCircle className="mr-2 h-4 w-4" />
            Accept Job
          </Button>
        )}

        {!showAcceptButton && (
          <Button variant="outline" className="w-full" onClick={() => router.push(`/operator/jobs/${job.id}`)}>
            <FileText className="mr-2 h-4 w-4" />
            View Details
          </Button>
        )}
      </CardContent>
    </Card>
  )

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading jobs...</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Jobs</h1>
          <p className="text-muted-foreground">Browse available jobs and manage your work</p>
        </div>

        <Tabs defaultValue="available" className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-3">
            <TabsTrigger value="available">
              Available
              {availableJobs.length > 0 && (
                <Badge className="ml-2" variant="secondary">
                  {availableJobs.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="active">
              Active
              {activeJobs.length > 0 && (
                <Badge className="ml-2" variant="default">
                  {activeJobs.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="completed">
              Completed
              {completedJobs.length > 0 && (
                <Badge className="ml-2" variant="outline">
                  {completedJobs.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="available" className="space-y-4">
            {availableJobs.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-lg font-medium">No available jobs</p>
                  <p className="text-sm text-muted-foreground">Check back later for new opportunities</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {availableJobs.map((job) => (
                  <JobCard key={job.id} job={job} showAcceptButton />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="active" className="space-y-4">
            {activeJobs.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-lg font-medium">No active jobs</p>
                  <p className="text-sm text-muted-foreground">Accept jobs from the available tab to get started</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {activeJobs.map((job) => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            {completedJobs.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-lg font-medium">No completed jobs</p>
                  <p className="text-sm text-muted-foreground">Your completed jobs will appear here</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {completedJobs.map((job) => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  )
}
