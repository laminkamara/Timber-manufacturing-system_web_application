"use client"

import { useEffect, useState, useMemo, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { createBrowserClient } from "@/lib/supabase/client"
import {
  Briefcase,
  FileCheck,
  Star,
  Trees,
  CheckCircle,
  XCircle,
  Download,
  Calendar,
  DollarSign,
  MapPin,
  Clock,
  AlertCircle,
  Edit,
  Plus,
  Upload,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AppLayout } from "@/components/app-layout"
// Machine types are now fetched from operator profile data
import { generatePermitPDF } from "@/lib/pdf-utils"
import { subscribeToJobs, subscribeToPermits, subscribeToNotifications, unsubscribe } from "@/lib/realtime"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { useToast } from "@/hooks/use-toast"

export default function OperatorDashboard() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const [operator, setOperator] = useState<any | null>(null)
  const [jobs, setJobs] = useState<any[]>([])
  const [permits, setPermits] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [editForm, setEditForm] = useState<any>({})
  const [isLoading, setIsLoading] = useState(true)
  const [isPortfolioDialogOpen, setIsPortfolioDialogOpen] = useState(false)
  const [portfolioForm, setPortfolioForm] = useState({ title: "", description: "", file: null as File | null })
  const [isUploadingPortfolio, setIsUploadingPortfolio] = useState(false)

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true)

      const { data: operatorData, error: operatorError } = await supabase
        .from("operator_profiles")
        .select(`
          *,
          users (
            id,
            email,
            first_name,
            last_name,
            phone,
            location,
            status
          )
        `)
        .eq("id", user?.id)
        .single()

      if (operatorError) throw operatorError

      const operatorProfile = {
        id: operatorData.id,
        firstName: operatorData.users.first_name,
        lastName: operatorData.users.last_name,
        email: operatorData.users.email,
        phone: operatorData.users.phone || "",
        location: operatorData.users.location || "",
        yearsOfExperience: operatorData.years_of_experience || 0,
        machines: operatorData.machines || [],
        hourlyRate: Number(operatorData.hourly_rate) || 0,
        status: operatorData.operator_status || "available",
        rating: Number(operatorData.rating) || 0,
        totalJobs: operatorData.total_jobs_completed || 0,
        bio: operatorData.users.bio || "",
        portfolio: operatorData.portfolio || [],
        approved: operatorData.approved || false,
      }

      setOperator(operatorProfile)
      setEditForm(operatorProfile)

      const { data: jobsData, error: jobsError } = await supabase
        .from("job_requests")
        .select(`
          *,
          timber_categories (name),
          job_operators!inner (operator_id, status)
        `)
        .eq("job_operators.operator_id", user?.id)

      if (jobsError && jobsError.code !== "PGRST116") throw jobsError

      // Get all pending jobs and filter for ones not assigned to this operator
      const { data: pendingJobsData, error: pendingError } = await supabase
        .from("job_requests")
        .select(`
          *,
          timber_categories (name),
          job_operators (operator_id, status)
        `)
        .eq("status", "pending")

      if (pendingError && pendingError.code !== "PGRST116") throw pendingError

      // Filter to only show jobs where this operator is not assigned
      const unassignedPendingJobs = (pendingJobsData || []).filter((job: any) => {
        const hasOperator = job.job_operators?.some((jo: any) => jo.operator_id === user?.id)
        return !hasOperator
      })

      const allJobs = [...(jobsData || []), ...unassignedPendingJobs]
      setJobs(allJobs)

      const { data: permitsData, error: permitsError } = await supabase
        .from("permits")
        .select("*")
        .eq("operator_id", user?.id)

      if (permitsError) throw permitsError
      setPermits(permitsData || [])

      const { data: customersData, error: customersError } = await supabase
        .from("users")
        .select(`
          *,
          customer_profiles (company_name, business_type)
        `)
        .eq("role", "customer")

      if (customersError) throw customersError
      setCustomers(customersData || [])
    } catch (error) {
      console.error("[v0] Error loading operator data:", error)
    } finally {
      setIsLoading(false)
    }
  }, [user?.id, supabase])

  useEffect(() => {
    if (!user || user.role !== "operator") {
      router.push("/login")
      return
    }

    let isMounted = true

    const loadDataSafe = async () => {
      if (!isMounted) return
      await loadData()
    }

    loadDataSafe()

    // Subscribe to real-time updates
    const jobsChannel = subscribeToJobs((payload) => {
      if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
        if (isMounted) {
          loadDataSafe() // Reload jobs when they change
        }
      }
    })

    const permitsChannel = subscribeToPermits((payload) => {
      if (payload.eventType === "INSERT" && payload.new.operator_id === user.id) {
        if (isMounted) {
          loadDataSafe() // Reload when new permit is issued
        }
      }
    }, `operator_id=eq.${user.id}`)

    const notificationsChannel = subscribeToNotifications(user.id, () => {
      // Notification center handles this
    })

    return () => {
      isMounted = false
      unsubscribe(jobsChannel)
      unsubscribe(permitsChannel)
      unsubscribe(notificationsChannel)
    }
  }, [user, router, loadData])

  const handleSaveProfile = async () => {
    if (!operator) return

    try {
      const { error: profileError } = await supabase
        .from("operator_profiles")
        .update({
          years_of_experience: editForm.yearsOfExperience,
          machines: editForm.machines,
          hourly_rate: editForm.hourlyRate,
          operator_status: editForm.status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", operator.id)

      if (profileError) throw profileError

      const { error: userError } = await supabase
        .from("users")
        .update({
          first_name: editForm.firstName,
          last_name: editForm.lastName,
          phone: editForm.phone,
          location: editForm.location,
          updated_at: new Date().toISOString(),
        })
        .eq("id", operator.id)

      if (userError) throw userError

      setOperator({ ...operator, ...editForm })
      setIsEditingProfile(false)
      await loadData()
    } catch (error) {
      console.error("[v0] Error saving profile:", error)
    }
  }

  const handleAcceptJob = async (jobId: string) => {
    try {
      const job = jobs.find((j) => j.id === jobId)
      
      const { error: jobOpError } = await supabase.from("job_operators").insert({
        job_id: jobId,
        operator_id: user?.id,
        status: "accepted",
      })

      if (jobOpError) throw jobOpError

      const { error: jobError } = await supabase
        .from("job_requests")
        .update({
          status: "in_progress",
          updated_at: new Date().toISOString(),
        })
        .eq("id", jobId)

      if (jobError) throw jobError

      // Get all admin users
      const { data: adminUsers } = await supabase
        .from("users")
        .select("id")
        .eq("role", "admin")

      const notifications = []

      // Notify customer
      if (job) {
        notifications.push({
          user_id: job.customer_id,
          title: "Job Accepted",
          message: `${operator?.firstName} ${operator?.lastName} has accepted your job request: ${job.title}`,
          type: "success",
          link: "/customer",
        })
      }

      // Notify all admins
      if (adminUsers) {
        adminUsers.forEach(admin => {
          notifications.push({
            user_id: admin.id,
            title: "Operator Accepted Job",
            message: `${operator?.firstName} ${operator?.lastName} has accepted job: ${job?.title || 'Job Request'}`,
            type: "info",
            link: "/admin/jobs",
          })
        })
      }

      if (notifications.length > 0) {
        await supabase.from("notifications").insert(notifications)
      }

      toast({
        title: "Success",
        description: "Job accepted successfully",
      })

      await loadData()
    } catch (error) {
      console.error("[v0] Error accepting job:", error)
      toast({
        title: "Error",
        description: "Failed to accept job",
        variant: "destructive",
      })
    }
  }

  const handleDeclineJob = async (jobId: string) => {
    try {
      const job = jobs.find((j) => j.id === jobId)
      
      const { error } = await supabase
        .from("job_requests")
        .update({
          status: "declined",
          updated_at: new Date().toISOString(),
        })
        .eq("id", jobId)

      if (error) throw error

      // Get all admin users
      const { data: adminUsers } = await supabase
        .from("users")
        .select("id")
        .eq("role", "admin")

      const notifications = []

      // Notify customer
      if (job) {
        notifications.push({
          user_id: job.customer_id,
          title: "Job Declined",
          message: `${operator?.firstName} ${operator?.lastName} has declined your job request: ${job.title}`,
          type: "warning",
          link: "/customer",
        })
      }

      // Notify all admins
      if (adminUsers) {
        adminUsers.forEach(admin => {
          notifications.push({
            user_id: admin.id,
            title: "Operator Declined Job",
            message: `${operator?.firstName} ${operator?.lastName} has declined job: ${job?.title || 'Job Request'}`,
            type: "warning",
            link: "/admin/jobs",
          })
        })
      }

      if (notifications.length > 0) {
        await supabase.from("notifications").insert(notifications)
      }

      toast({
        title: "Success",
        description: "Job declined",
      })

      await loadData()
    } catch (error) {
      console.error("[v0] Error declining job:", error)
      toast({
        title: "Error",
        description: "Failed to decline job",
        variant: "destructive",
      })
    }
  }

  const handleUpdateStatus = async (status: "available" | "working" | "busy") => {
    if (!operator) return

    try {
      const { error } = await supabase
        .from("operator_profiles")
        .update({
          operator_status: status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", operator.id)

      if (error) throw error

      setOperator({ ...operator, status })
    } catch (error) {
      console.error("[v0] Error updating status:", error)
    }
  }

  const handleDownloadPermit = async (permitId: string) => {
    const permit = permits.find((p) => p.id === permitId)
    if (!permit) return

    const job = jobs.find((j) => j.id === permit.job_id)
    const customer = customers.find((c) => c.id === permit.customer_id)
    if (!job || !customer || !operator) return

    await generatePermitPDF(
      permit,
      { title: job.timber_categories?.name || "Job", location: job.location, timber_category: job.timber_categories?.name },
      { name: `${operator.firstName} ${operator.lastName}`, location: operator.location },
      { name: `${customer.first_name} ${customer.last_name}` }
    )
  }

  const handleToggleMachine = (machine: string) => {
    const currentMachines = editForm.machines || []
    const newMachines = currentMachines.includes(machine)
      ? currentMachines.filter((m: string) => m !== machine)
      : [...currentMachines, machine]
    setEditForm({ ...editForm, machines: newMachines })
  }

  const handleAddPortfolioItem = async () => {
    if (!portfolioForm.file || !portfolioForm.title) {
      toast({
        title: "Error",
        description: "Please provide a title and select a file",
        variant: "destructive",
      })
      return
    }

    // Check file size (max 10MB)
    if (portfolioForm.file.size > 10 * 1024 * 1024) {
      toast({
        title: "Error",
        description: "File size must be less than 10MB",
        variant: "destructive",
      })
      return
    }

    try {
      setIsUploadingPortfolio(true)

      // Upload file to storage
      const fileExt = portfolioForm.file.name.split(".").pop()
      const fileName = `${user?.id}-${Date.now()}.${fileExt}`
      const filePath = `${user?.id}/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from("portfolio")
        .upload(filePath, portfolioForm.file, {
          contentType: portfolioForm.file.type,
          upsert: false,
        })

      if (uploadError) {
        console.error("Upload error:", uploadError)
        throw new Error(uploadError.message || "Failed to upload file")
      }

      // Get public URL
      const { data: urlData } = supabase.storage.from("portfolio").getPublicUrl(filePath)

      // Add to portfolio array
      const newPortfolioItem = {
        id: Date.now().toString(),
        title: portfolioForm.title,
        description: portfolioForm.description,
        url: urlData.publicUrl,
        type: portfolioForm.file.type.startsWith("image") ? "image" : "video",
        uploaded_at: new Date().toISOString(),
      }

      const updatedPortfolio = [...(operator.portfolio || []), newPortfolioItem]

      // Update database
      const { error: updateError } = await supabase
        .from("operator_profiles")
        .update({ portfolio: updatedPortfolio })
        .eq("id", user?.id)

      if (updateError) {
        console.error("Database update error:", updateError)
        throw new Error(updateError.message || "Failed to update portfolio")
      }

      // Success!
      toast({
        title: "Success",
        description: "Portfolio item added successfully!",
      })

      setOperator({ ...operator, portfolio: updatedPortfolio })
      setIsPortfolioDialogOpen(false)
      setPortfolioForm({ title: "", description: "", file: null })
      
      // Reload data to ensure everything is in sync
      await loadData()
    } catch (error: any) {
      console.error("Error adding portfolio item:", error)
      
      let errorMessage = "Failed to add portfolio item"
      
      if (error.message?.includes("Bucket not found")) {
        errorMessage = "Storage bucket not set up. Please run the portfolio setup script (010_create_portfolio_bucket.sql) in your Supabase SQL Editor."
      } else if (error.message) {
        errorMessage = error.message
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setIsUploadingPortfolio(false)
    }
  }

  const handleDeletePortfolioItem = async (itemId: string) => {
    try {
      const updatedPortfolio = operator.portfolio.filter((item: any) => item.id !== itemId)

      const { error } = await supabase
        .from("operator_profiles")
        .update({ portfolio: updatedPortfolio })
        .eq("id", user?.id)

      if (error) throw error

      toast({
        title: "Success",
        description: "Portfolio item deleted successfully",
      })

      setOperator({ ...operator, portfolio: updatedPortfolio })
      await loadData()
    } catch (error: any) {
      console.error("Error deleting portfolio item:", error)
      toast({
        title: "Error",
        description: "Failed to delete portfolio item",
        variant: "destructive",
      })
    }
  }

  // Use useMemo to prevent recalculation on every render and avoid setState during render
  const myJobs = useMemo(() => {
    return jobs.filter((job) => job.job_operators?.some((jo: any) => jo.operator_id === user?.id))
  }, [jobs, user?.id])

  const pendingJobs = useMemo(() => {
    return jobs.filter((job) => {
      // Jobs that are pending and not assigned to this operator
      const isPending = job.status === "pending"
      const isNotAssigned = !job.job_operators?.some((jo: any) => jo.operator_id === user?.id)
      return isPending && isNotAssigned
    })
  }, [jobs, user?.id])

  const activeJobs = useMemo(() => {
    return myJobs.filter((job) => job.status === "accepted" || job.status === "in-progress" || job.status === "approved")
  }, [myJobs])

  const completedJobs = useMemo(() => {
    return myJobs.filter((job) => job.status === "completed")
  }, [myJobs])

  if (!user || user.role !== "operator") {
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

  if (!operator?.approved) {
    return (
      <AppLayout>
        <div className="flex min-h-[60vh] items-center justify-center px-4">
          <Card className="w-full max-w-md border-border bg-card">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Clock className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Application Under Review</CardTitle>
              <CardDescription>Your operator application is being reviewed by our admin team</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg bg-muted/30 p-4">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Thank you for registering as an operator. Our team is currently reviewing your application and will
                  notify you once it's approved. This usually takes 1-2 business days.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Profile Summary Card */}
        <Card className="border-border bg-card">
          <CardContent className="pt-6">
            <div className="flex items-start gap-6">
              <Avatar className="h-20 w-20">
                <AvatarFallback className="bg-primary/10 text-2xl text-primary">
                  {operator.firstName[0]}
                  {operator.lastName[0]}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="mb-2 flex items-start justify-between">
                  <div>
                    <h2 className="text-2xl font-bold">
                      {operator.firstName} {operator.lastName}
                    </h2>
                    <p className="text-muted-foreground">{operator.location || "Location not set"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <div className="mb-1 flex items-center gap-1 text-lg font-semibold">
                        <Star className="h-5 w-5 fill-primary text-primary" />
                        {operator.rating.toFixed(1)}
                      </div>
                      <p className="text-sm text-muted-foreground">{operator.totalJobs} jobs</p>
                    </div>
                    <Dialog open={isEditingProfile} onOpenChange={setIsEditingProfile}>
                      <DialogTrigger asChild>
                        <Button size="sm" variant="outline" className="gap-2 bg-transparent">
                          <Edit className="h-4 w-4" />
                          Edit Profile
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>Edit Profile</DialogTitle>
                          <DialogDescription>Update your professional information</DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div className="grid gap-4 md:grid-cols-2">
                            <div className="space-y-2">
                              <Label>First Name</Label>
                              <Input
                                value={editForm.firstName || ""}
                                onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                                className="bg-background"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>Last Name</Label>
                              <Input
                                value={editForm.lastName || ""}
                                onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                                className="bg-background"
                              />
                            </div>
                          </div>

                          <div className="space-y-2">
                            <Label>Phone</Label>
                            <Input
                              value={editForm.phone || ""}
                              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                              className="bg-background"
                            />
                          </div>

                          <div className="space-y-2">
                            <Label>Location</Label>
                            <Input
                              placeholder="City, State"
                              value={editForm.location || ""}
                              onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                              className="bg-background"
                            />
                          </div>

                          <div className="grid gap-4 md:grid-cols-2">
                            <div className="space-y-2">
                              <Label>Years of Experience</Label>
                              <Input
                                type="number"
                                value={editForm.yearsOfExperience || 0}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, yearsOfExperience: Number(e.target.value) })
                                }
                                className="bg-background"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>Hourly Rate (Le)</Label>
                              <Input
                                type="number"
                                value={editForm.hourlyRate || 0}
                                onChange={(e) => setEditForm({ ...editForm, hourlyRate: Number(e.target.value) })}
                                className="bg-background"
                              />
                            </div>
                          </div>

                          <div className="space-y-2">
                            <Label>Bio</Label>
                            <Textarea
                              placeholder="Tell customers about your experience and expertise..."
                              value={editForm.bio || ""}
                              onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                              className="min-h-24 bg-background"
                            />
                          </div>

                          <div className="space-y-2">
                            <Label>Machines You Can Operate</Label>
                            <Input
                              placeholder="Enter machines separated by commas (e.g., Chainsaw, Skidder, Forwarder)"
                              value={Array.isArray(editForm.machines) ? editForm.machines.join(", ") : editForm.machines || ""}
                              onChange={(e) => {
                                const machines = e.target.value.split(",").map(m => m.trim()).filter(Boolean)
                                setEditForm({ ...editForm, machines })
                              }}
                              className="bg-background"
                            />
                            <p className="text-xs text-muted-foreground">
                              Current machines: {Array.isArray(editForm.machines) ? editForm.machines.join(", ") : "None"}
                            </p>
                          </div>

                          <Button onClick={handleSaveProfile} className="w-full">
                            Save Changes
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>
                <div className="mb-3 flex flex-wrap gap-2">
                  {(operator.machines || []).length > 0 ? (
                    operator.machines.map((machine: string) => (
                      <Badge key={machine} variant="secondary">
                        {machine}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant="outline">No machines listed</Badge>
                  )}
                </div>
                <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
                  {operator.bio || "No bio added yet"}
                </p>
                <div className="mb-4 grid gap-2 text-sm md:grid-cols-3">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <span>Le {operator.hourlyRate}/hour</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-muted-foreground" />
                    <span>{operator.yearsOfExperience} years exp.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <span>{operator.location || "Not set"}</span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">Status:</span>
                    <Select value={operator.status} onValueChange={handleUpdateStatus}>
                      <SelectTrigger className="h-8 w-32 bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="available">Available</SelectItem>
                        <SelectItem value="working">Working</SelectItem>
                        <SelectItem value="busy">Busy</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Active Jobs</CardTitle>
              <Briefcase className="h-4 w-4 text-muted-foreground" />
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

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Permits</CardTitle>
              <FileCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{permits.length}</div>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Rating</CardTitle>
              <Star className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{operator.rating.toFixed(1)}</div>
            </CardContent>
          </Card>
        </div>

        {/* Main Tabs Section */}
        <Tabs defaultValue="available" className="space-y-4">
          <TabsList>
            <TabsTrigger value="available">
              Available Jobs
              {pendingJobs.length > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {pendingJobs.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="my-jobs">My Jobs</TabsTrigger>
            <TabsTrigger value="permits">Permits</TabsTrigger>
            <TabsTrigger value="portfolio">Portfolio</TabsTrigger>
          </TabsList>

          <TabsContent value="available" className="space-y-4">
                <Card className="border-border bg-card">
                  <CardHeader>
                    <CardTitle>Available Job Requests</CardTitle>
                    <CardDescription>Review and accept job requests from customers</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {pendingJobs.length === 0 ? (
                      <div className="py-8 text-center text-muted-foreground">No available jobs at the moment</div>
                    ) : (
                      <div className="space-y-4">
                        {pendingJobs.map((job) => {
                          const customer = customers.find((c) => c.id === job.customer_id)
                          return (
                            <div key={job.id} className="rounded-lg border border-border bg-background p-4">
                              <div className="mb-3 flex items-start justify-between">
                                <div>
                                  <h3 className="font-semibold">{job.timber_categories?.name || "Timber Job"}</h3>
                                  <p className="text-sm text-muted-foreground">
                                    {customer?.customer_profiles?.company_name ||
                                      `${customer?.first_name || ""} ${customer?.last_name || ""}`.trim() ||
                                      "Unknown Customer"}
                                  </p>
                                </div>
                                <Badge variant="outline">Le {job.budget ? job.budget.toLocaleString() : "0"}</Badge>
                              </div>
                              <p className="mb-3 text-sm leading-relaxed">{job.description}</p>
                              <div className="mb-4 grid gap-2 text-sm md:grid-cols-2">
                                <div className="flex items-center gap-2">
                                  <MapPin className="h-4 w-4 text-muted-foreground" />
                                  <span>{job.location}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Calendar className="h-4 w-4 text-muted-foreground" />
                                  <span>
                                    {new Date(job.start_date).toLocaleDateString()} -{" "}
                                    {new Date(job.end_date).toLocaleDateString()}
                                  </span>
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <Button size="sm" onClick={() => handleAcceptJob(job.id)} className="gap-2">
                                  <CheckCircle className="h-4 w-4" />
                                  Accept Job
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDeclineJob(job.id)}
                                  className="gap-2"
                                >
                                  <XCircle className="h-4 w-4" />
                                  Decline
                                </Button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="my-jobs" className="space-y-4">
                <Card className="border-border bg-card">
                  <CardHeader>
                    <CardTitle>My Jobs</CardTitle>
                    <CardDescription>Manage your accepted and ongoing jobs</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {myJobs.length === 0 ? (
                      <div className="py-8 text-center text-muted-foreground">No jobs yet</div>
                    ) : (
                      <div className="space-y-4">
                        {myJobs.map((job) => {
                          const customer = customers.find((c) => c.id === job.customer_id)
                          return (
                            <div key={job.id} className="rounded-lg border border-border bg-background p-4">
                              <div className="mb-2 flex items-start justify-between">
                                <div>
                                  <h3 className="font-semibold">{job.timber_categories?.name || "Timber Job"}</h3>
                                  <p className="text-sm text-muted-foreground">
                                    {customer?.customer_profiles?.company_name ||
                                      `${customer?.first_name || ""} ${customer?.last_name || ""}`.trim() ||
                                      "Unknown Customer"}
                                  </p>
                                </div>
                                <Badge
                                  variant={
                                    job.status === "completed"
                                      ? "default"
                                      : job.status === "in-progress"
                                        ? "secondary"
                                        : "outline"
                                  }
                                >
                                  {job.status}
                                </Badge>
                              </div>
                              <p className="mb-2 text-sm leading-relaxed">{job.description}</p>
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">{job.location}</span>
                                <span className="font-medium">Le {job.budget.toLocaleString()}</span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="permits" className="space-y-4">
                <Card className="border-border bg-card">
                  <CardHeader>
                    <CardTitle>My Permits</CardTitle>
                    <CardDescription>Download and manage your operation permits</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {permits.length === 0 ? (
                      <div className="py-8 text-center">
                        <AlertCircle className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                        <p className="text-muted-foreground">No permits issued yet</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Permits will be issued by admin once jobs are approved
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {permits.map((permit) => (
                          <div key={permit.id} className="rounded-lg border border-border bg-background p-4">
                            <div className="mb-2 flex items-start justify-between">
                              <div>
                                <h3 className="font-mono font-semibold">{permit.permit_number}</h3>
                                <p className="text-sm text-muted-foreground">
                                  {permit.timber_category} - {permit.location}
                                </p>
                              </div>
                              <Badge
                                variant={
                                  permit.status === "active"
                                    ? "default"
                                    : permit.status === "expired"
                                      ? "secondary"
                                      : "destructive"
                                }
                              >
                                {permit.status}
                              </Badge>
                            </div>
                            <div className="mb-3 text-xs text-muted-foreground">
                              Issued: {permit.issue_date ? new Date(permit.issue_date).toLocaleDateString() : "N/A"} | Expires:{" "}
                              {permit.expiry_date ? new Date(permit.expiry_date).toLocaleDateString() : "N/A"}
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-2 bg-transparent"
                              onClick={() => handleDownloadPermit(permit.id)}
                            >
                              <Download className="h-4 w-4" />
                              Download Permit
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="portfolio" className="space-y-4">
                <Card className="border-border bg-card">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>Portfolio</CardTitle>
                        <CardDescription>Showcase your past work and operations</CardDescription>
                      </div>
                      <Dialog open={isPortfolioDialogOpen} onOpenChange={setIsPortfolioDialogOpen}>
                        <DialogTrigger asChild>
                          <Button size="sm" className="gap-2">
                            <Plus className="h-4 w-4" />
                            Add Item
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Add Portfolio Item</DialogTitle>
                            <DialogDescription>Upload an image or video of your work</DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label>Title</Label>
                              <Input
                                placeholder="e.g., Timber Harvesting in Forest A"
                                value={portfolioForm.title}
                                onChange={(e) => setPortfolioForm({ ...portfolioForm, title: e.target.value })}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>Description</Label>
                              <Textarea
                                placeholder="Describe the project..."
                                value={portfolioForm.description}
                                onChange={(e) => setPortfolioForm({ ...portfolioForm, description: e.target.value })}
                                rows={3}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>File (Image or Video)</Label>
                              <Input
                                type="file"
                                accept="image/*,video/*"
                                onChange={(e) =>
                                  setPortfolioForm({ ...portfolioForm, file: e.target.files?.[0] || null })
                                }
                              />
                              <p className="text-xs text-muted-foreground">Max file size: 10MB</p>
                            </div>
                            <Button
                              onClick={handleAddPortfolioItem}
                              disabled={!portfolioForm.file || !portfolioForm.title || isUploadingPortfolio}
                              className="w-full"
                            >
                              {isUploadingPortfolio ? "Uploading..." : "Add to Portfolio"}
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {(operator.portfolio || []).length === 0 ? (
                      <div className="py-8 text-center">
                        <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                        <p className="text-muted-foreground">No portfolio items yet</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Add images and videos of your past operations
                        </p>
                      </div>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {operator.portfolio.map((item: any) => (
                          <div key={item.id} className="group relative rounded-lg border border-border bg-background overflow-hidden">
                            {item.type === "image" ? (
                              <img
                                src={item.url}
                                alt={item.title}
                                className="w-full aspect-video object-cover"
                              />
                            ) : (
                              <video
                                src={item.url}
                                className="w-full aspect-video object-cover"
                                controls
                              />
                            )}
                            <div className="p-3">
                              <h4 className="font-semibold text-sm mb-1">{item.title}</h4>
                              <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                            </div>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => handleDeletePortfolioItem(item.id)}
                            >
                              Delete
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </AppLayout>
  )
}
