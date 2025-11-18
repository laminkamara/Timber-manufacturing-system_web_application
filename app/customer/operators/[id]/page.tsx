"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { createBrowserClient } from "@/lib/supabase/client"
import { 
  Star, 
  MapPin, 
  DollarSign, 
  Briefcase, 
  Award, 
  ArrowLeft, 
  MessageSquare,
  Phone,
  Mail
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { AppLayout } from "@/components/app-layout"
import { useToast } from "@/hooks/use-toast"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function OperatorDetailPage() {
  const { user } = useAuth()
  const router = useRouter()
  const params = useParams()
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const [operator, setOperator] = useState<any | null>(null)
  const [reviews, setReviews] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isHireDialogOpen, setIsHireDialogOpen] = useState(false)
  const [hireForm, setHireForm] = useState({
    title: "",
    description: "",
    location: "",
    startDate: "",
    endDate: "",
    budget: "",
  })
  const [isSubmittingHire, setIsSubmittingHire] = useState(false)

  useEffect(() => {
    if (!user || user.role !== "customer") {
      router.push("/login")
      return
    }
    loadOperatorDetail()
  }, [user, router, params.id])

  const loadOperatorDetail = async () => {
    try {
      setIsLoading(true)

      const { data: operatorData, error: operatorError } = await supabase
        .from("operator_profiles")
        .select(`
          *,
          users!inner (
            id,
            email,
            first_name,
            last_name,
            phone,
            location,
            status,
            avatar_url
          )
        `)
        .eq("users.id", params.id)
        .eq("approved", true)
        .single()

      if (operatorError) throw operatorError

      const formattedOperator = {
        id: operatorData.users.id,
        firstName: operatorData.users.first_name,
        lastName: operatorData.users.last_name,
        email: operatorData.users.email,
        phone: operatorData.users.phone,
        location: operatorData.users.location || "Not specified",
        avatarUrl: operatorData.users.avatar_url,
        specializations: operatorData.specialization || [],
        machineTypes: operatorData.machines || [],
        rating: Number(operatorData.rating) || 0,
        hourlyRate: Number(operatorData.hourly_rate) || 0,
        experience: operatorData.years_of_experience || 0,
        completedJobs: operatorData.total_jobs_completed || 0,
        bio: operatorData.users.bio || "No bio provided",
        portfolio: operatorData.portfolio || [],
        certifications: operatorData.certifications || [],
        available: operatorData.operator_status === "available",
      }

      setOperator(formattedOperator)

      // Load reviews
      const { data: reviewsData, error: reviewsError } = await supabase
        .from("reviews")
        .select(`
          *,
          customer:users!reviews_customer_id_fkey(first_name, last_name),
          job_requests(title)
        `)
        .eq("operator_id", params.id)
        .order("created_at", { ascending: false })

      if (reviewsError && reviewsError.code !== "PGRST116") {
        console.error("Error loading reviews:", reviewsError)
      }

      setReviews(reviewsData || [])
    } catch (error: any) {
      console.error("Error loading operator:", error)
      toast({
        title: "Error",
        description: "Failed to load operator details",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleHireOperator = async () => {
    if (!hireForm.title || !hireForm.description || !hireForm.location || !hireForm.budget) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    try {
      setIsSubmittingHire(true)

      // Create job request
      const { data: jobData, error: jobError } = await supabase
        .from("job_requests")
        .insert({
          customer_id: user?.id,
          title: hireForm.title,
          description: hireForm.description,
          location: hireForm.location,
          start_date: hireForm.startDate || null,
          end_date: hireForm.endDate || null,
          budget: parseFloat(hireForm.budget),
          status: "pending",
        })
        .select()
        .single()

      if (jobError) throw jobError

      // Get all admin users
      const { data: adminUsers, error: adminError } = await supabase
        .from("users")
        .select("id")
        .eq("role", "admin")

      if (adminError) {
        console.error("Error fetching admins:", adminError)
      }

      // Create notification for operator
      const operatorNotification = {
        user_id: operator.id,
        title: "New Job Request",
        message: `${user?.firstName || "A customer"} ${user?.lastName || ""} has requested your services for: ${hireForm.title}`,
        type: "job_request",
        link: "/operator",
      }

      // Create notifications for all admins
      const adminNotifications = (adminUsers || []).map((admin) => ({
        user_id: admin.id,
        title: "New Job Request",
        message: `Customer ${user?.firstName || ""} ${user?.lastName || ""} has requested ${operator.firstName} ${operator.lastName} for: ${hireForm.title}`,
        type: "job_request",
        link: "/admin/jobs",
      }))

      // Send all notifications at once
      const allNotifications = [operatorNotification, ...adminNotifications]
      
      const { error: notifError } = await supabase
        .from("notifications")
        .insert(allNotifications)

      if (notifError) {
        console.error("Error sending notifications:", notifError)
      }

      toast({
        title: "Success",
        description: "Job request sent successfully!",
      })

      setIsHireDialogOpen(false)
      setHireForm({
        title: "",
        description: "",
        location: "",
        startDate: "",
        endDate: "",
        budget: "",
      })
      
      router.push("/customer")
    } catch (error: any) {
      console.error("Error hiring operator:", error)
      
      let errorMessage = "Failed to send job request"
      
      if (error.message) {
        errorMessage = error.message
      } else if (error.code === "23503") {
        errorMessage = "Invalid data. Please check all fields and try again."
      } else if (error.code === "PGRST301") {
        errorMessage = "Database error. Please contact support."
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setIsSubmittingHire(false)
    }
  }

  const handleSendMessage = () => {
    router.push(`/customer?message=${operator.id}`)
  }

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading operator profile...</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  if (!operator) {
    return (
      <AppLayout>
        <Card>
          <CardContent className="py-12 text-center">
            <h3 className="text-lg font-semibold mb-2">Operator not found</h3>
            <p className="text-sm text-muted-foreground mb-4">
              This operator may not be available or doesn't exist
            </p>
            <Button onClick={() => router.push("/customer/operators")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Operators
            </Button>
          </CardContent>
        </Card>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Back Button */}
        <Button variant="ghost" onClick={() => router.push("/customer/operators")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Operators
        </Button>

        {/* Operator Profile Header */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-6">
              <Avatar className="h-32 w-32">
                <AvatarFallback className="bg-primary/10 text-primary text-3xl">
                  {operator.firstName[0]}
                  {operator.lastName[0]}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h1 className="text-3xl font-bold">
                      {operator.firstName} {operator.lastName}
                    </h1>
                    <p className="text-muted-foreground flex items-center gap-2 mt-1">
                      <MapPin className="h-4 w-4" />
                      {operator.location}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-1 text-2xl font-bold">
                      <Star className="h-6 w-6 fill-yellow-400 text-yellow-400" />
                      {operator.rating.toFixed(1)}
                    </div>
                    <Badge variant={operator.available ? "default" : "secondary"} className="mt-2">
                      {operator.available ? "Available" : "Unavailable"}
                    </Badge>
                  </div>
                </div>

                <p className="text-muted-foreground leading-relaxed mb-4">{operator.bio}</p>

                <div className="flex flex-wrap gap-2 mb-4">
                  {operator.specializations.map((spec: string) => (
                    <Badge key={spec} variant="outline">
                      {spec}
                    </Badge>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5 text-green-600" />
                    <div>
                      <div className="font-semibold text-green-600">Le {operator.hourlyRate}</div>
                      <div className="text-xs text-muted-foreground">Per Hour</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-primary" />
                    <div>
                      <div className="font-semibold">{operator.experience} years</div>
                      <div className="text-xs text-muted-foreground">Experience</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5 text-primary" />
                    <div>
                      <div className="font-semibold">{operator.completedJobs}</div>
                      <div className="text-xs text-muted-foreground">Jobs Done</div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Dialog open={isHireDialogOpen} onOpenChange={setIsHireDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="flex-1">Hire Operator</Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Hire {operator.firstName} {operator.lastName}</DialogTitle>
                        <DialogDescription>
                          Send a job request to this operator
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label>Job Title *</Label>
                          <Input
                            placeholder="e.g., Timber Harvesting Project"
                            value={hireForm.title}
                            onChange={(e) => setHireForm({ ...hireForm, title: e.target.value })}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>Description *</Label>
                          <Textarea
                            placeholder="Describe the job requirements..."
                            value={hireForm.description}
                            onChange={(e) => setHireForm({ ...hireForm, description: e.target.value })}
                            rows={4}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>Location *</Label>
                          <Input
                            placeholder="Job location"
                            value={hireForm.location}
                            onChange={(e) => setHireForm({ ...hireForm, location: e.target.value })}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Start Date</Label>
                            <Input
                              type="date"
                              value={hireForm.startDate}
                              onChange={(e) => setHireForm({ ...hireForm, startDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>End Date</Label>
                            <Input
                              type="date"
                              value={hireForm.endDate}
                              onChange={(e) => setHireForm({ ...hireForm, endDate: e.target.value })}
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label>Budget (Le) *</Label>
                          <Input
                            type="number"
                            placeholder="Enter budget amount"
                            value={hireForm.budget}
                            onChange={(e) => setHireForm({ ...hireForm, budget: e.target.value })}
                          />
                        </div>

                        <Button
                          onClick={handleHireOperator}
                          disabled={isSubmittingHire}
                          className="w-full"
                        >
                          {isSubmittingHire ? "Sending..." : "Send Job Request"}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>

                  <Button variant="outline" onClick={handleSendMessage}>
                    <MessageSquare className="mr-2 h-4 w-4" />
                    Message
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs defaultValue="portfolio" className="space-y-4">
          <TabsList>
            <TabsTrigger value="portfolio">Portfolio</TabsTrigger>
            <TabsTrigger value="skills">Skills & Equipment</TabsTrigger>
            <TabsTrigger value="reviews">Reviews ({reviews.length})</TabsTrigger>
            <TabsTrigger value="contact">Contact</TabsTrigger>
          </TabsList>

          <TabsContent value="portfolio">
            <Card>
              <CardHeader>
                <CardTitle>Portfolio</CardTitle>
                <CardDescription>Past work and completed projects</CardDescription>
              </CardHeader>
              <CardContent>
                {operator.portfolio.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    No portfolio items to display
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {operator.portfolio.map((item: any) => (
                      <div key={item.id} className="rounded-lg border overflow-hidden">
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
                          <h4 className="font-semibold mb-1">{item.title}</h4>
                          <p className="text-sm text-muted-foreground">{item.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="skills">
            <Card>
              <CardHeader>
                <CardTitle>Skills & Equipment</CardTitle>
                <CardDescription>Machines and equipment this operator can handle</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">Machine Types</h4>
                    <div className="flex flex-wrap gap-2">
                      {operator.machineTypes.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No machines listed</p>
                      ) : (
                        operator.machineTypes.map((machine: string) => (
                          <Badge key={machine} variant="secondary">
                            {machine}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-2">Specializations</h4>
                    <div className="flex flex-wrap gap-2">
                      {operator.specializations.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No specializations listed</p>
                      ) : (
                        operator.specializations.map((spec: string) => (
                          <Badge key={spec} variant="outline">
                            {spec}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>

                  {operator.certifications.length > 0 && (
                    <div>
                      <h4 className="font-semibold mb-2">Certifications</h4>
                      <ul className="space-y-2">
                        {operator.certifications.map((cert: any, index: number) => (
                          <li key={index} className="flex items-center gap-2">
                            <Award className="h-4 w-4 text-primary" />
                            <span>{cert}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="reviews">
            <Card>
              <CardHeader>
                <CardTitle>Customer Reviews</CardTitle>
                <CardDescription>Feedback from past clients</CardDescription>
              </CardHeader>
              <CardContent>
                {reviews.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    No reviews yet
                  </div>
                ) : (
                  <div className="space-y-4">
                    {reviews.map((review) => (
                      <div key={review.id} className="border-b pb-4 last:border-0">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="font-semibold">
                              {review.customer.first_name} {review.customer.last_name}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {review.job_requests?.title}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {[...Array(5)].map((_, i) => (
                              <Star
                                key={i}
                                className={`h-4 w-4 ${
                                  i < review.rating
                                    ? "fill-yellow-400 text-yellow-400"
                                    : "text-gray-300"
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-sm">{review.comment}</p>
                        <p className="text-xs text-muted-foreground mt-2">
                          {new Date(review.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="contact">
            <Card>
              <CardHeader>
                <CardTitle>Contact Information</CardTitle>
                <CardDescription>Get in touch with this operator</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <Mail className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <div className="text-sm font-medium">Email</div>
                    <div className="text-sm text-muted-foreground">{operator.email}</div>
                  </div>
                </div>

                {operator.phone && (
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                    <Phone className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <div className="text-sm font-medium">Phone</div>
                      <div className="text-sm text-muted-foreground">{operator.phone}</div>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <MapPin className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <div className="text-sm font-medium">Location</div>
                    <div className="text-sm text-muted-foreground">{operator.location}</div>
                  </div>
                </div>

                <Button onClick={handleSendMessage} className="w-full">
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Send Message
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  )
}
