"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createBrowserClient } from "@/lib/supabase/client"
import { Star, ThumbsUp, MessageSquare, User, Calendar } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { AppLayout } from "@/components/app-layout"
import { useToast } from "@/hooks/use-toast"
import { format } from "date-fns"

export default function OperatorReviewsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const [reviews, setReviews] = useState<any[]>([])
  const [stats, setStats] = useState({
    averageRating: 0,
    totalReviews: 0,
    ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  })
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!user || user.role !== "operator") {
      router.push("/login")
      return
    }
    loadReviews()
  }, [user, router])

  const loadReviews = async () => {
    try {
      setIsLoading(true)

      // Load reviews for this operator
      const { data: reviewsData, error: reviewsError } = await supabase
        .from("reviews")
        .select(`
          *,
          customers:users!reviews_customer_id_fkey (
            first_name,
            last_name
          ),
          job_requests (
            title
          )
        `)
        .eq("operator_id", user?.id)
        .order("created_at", { ascending: false })

      if (reviewsError) throw reviewsError

      setReviews(reviewsData || [])

      // Calculate statistics
      if (reviewsData && reviewsData.length > 0) {
        const total = reviewsData.length
        const sum = reviewsData.reduce((acc, review) => acc + review.rating, 0)
        const average = sum / total

        const breakdown = reviewsData.reduce((acc, review) => {
          acc[review.rating] = (acc[review.rating] || 0) + 1
          return acc
        }, {} as Record<number, number>)

        setStats({
          averageRating: average,
          totalReviews: total,
          ratingBreakdown: {
            5: breakdown[5] || 0,
            4: breakdown[4] || 0,
            3: breakdown[3] || 0,
            2: breakdown[2] || 0,
            1: breakdown[1] || 0,
          },
        })
      }
    } catch (error: any) {
      console.error("Error loading reviews:", error)
      toast({
        title: "Error",
        description: "Failed to load reviews",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const renderStars = (rating: number) => {
    return (
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`h-4 w-4 ${star <= rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"}`}
          />
        ))}
      </div>
    )
  }

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading reviews...</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Customer Reviews</h1>
          <p className="text-muted-foreground">See what customers are saying about your work</p>
        </div>

        {/* Statistics Overview */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-5xl font-bold text-yellow-500 mb-2">{stats.averageRating.toFixed(1)}</div>
                <div className="flex justify-center mb-2">{renderStars(Math.round(stats.averageRating))}</div>
                <p className="text-sm text-muted-foreground">Average Rating</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-5xl font-bold mb-2">{stats.totalReviews}</div>
                <p className="text-sm text-muted-foreground">Total Reviews</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-5xl font-bold text-green-500 mb-2">
                  {stats.totalReviews > 0
                    ? Math.round(
                        ((stats.ratingBreakdown[5] + stats.ratingBreakdown[4]) / stats.totalReviews) * 100
                      )
                    : 0}
                  %
                </div>
                <p className="text-sm text-muted-foreground">Positive Reviews</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Rating Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Rating Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[5, 4, 3, 2, 1].map((rating) => {
              const count = stats.ratingBreakdown[rating as keyof typeof stats.ratingBreakdown]
              const percentage = stats.totalReviews > 0 ? (count / stats.totalReviews) * 100 : 0

              return (
                <div key={rating} className="flex items-center gap-3">
                  <div className="flex items-center gap-1 w-20">
                    <span className="text-sm font-medium">{rating}</span>
                    <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  </div>
                  <div className="flex-1 bg-secondary rounded-full h-2">
                    <div
                      className="bg-yellow-400 h-2 rounded-full transition-all"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <span className="text-sm text-muted-foreground w-12 text-right">{count}</span>
                </div>
              )
            })}
          </CardContent>
        </Card>

        {/* Reviews List */}
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">All Reviews</h2>

          {reviews.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <MessageSquare className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Reviews Yet</h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Complete jobs and provide excellent service to start receiving customer reviews.
                </p>
              </CardContent>
            </Card>
          ) : (
            reviews.map((review) => (
              <Card key={review.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <Avatar className="h-12 w-12">
                      <AvatarFallback className="bg-primary/10 text-primary">
                        {review.customers?.first_name?.[0]}
                        {review.customers?.last_name?.[0]}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold">
                            {review.customers?.first_name} {review.customers?.last_name}
                          </p>
                          <p className="text-sm text-muted-foreground">{review.job_requests?.title}</p>
                        </div>
                        <div className="text-right">
                          {renderStars(review.rating)}
                          <p className="text-xs text-muted-foreground mt-1">
                            {format(new Date(review.created_at), "MMM dd, yyyy")}
                          </p>
                        </div>
                      </div>

                      {review.comment && (
                        <p className="text-sm leading-relaxed border-l-2 border-primary/20 pl-4">{review.comment}</p>
                      )}

                      {review.would_recommend && (
                        <Badge variant="outline" className="gap-1">
                          <ThumbsUp className="h-3 w-3" />
                          Would recommend
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  )
}
