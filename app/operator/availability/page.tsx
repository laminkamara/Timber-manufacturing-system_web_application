"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { createBrowserClient } from "@/lib/supabase/client"
import { Calendar, Clock, Plus, Trash2, Save } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { AppLayout } from "@/components/app-layout"
import { useToast } from "@/hooks/use-toast"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
const TIME_SLOTS = Array.from({ length: 24 }, (_, i) => `${i.toString().padStart(2, "0")}:00`)

export default function OperatorAvailabilityPage() {
  const { user } = useAuth()
  const router = useRouter()
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const [availability, setAvailability] = useState<any>({})
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isAvailable, setIsAvailable] = useState(true)

  useEffect(() => {
    if (!user || user.role !== "operator") {
      router.push("/login")
      return
    }
    loadAvailability()
  }, [user, router])

  const loadAvailability = async () => {
    try {
      setIsLoading(true)

      // Load operator profile to get availability status
      const { data: profile, error: profileError } = await supabase
        .from("operator_profiles")
        .select("*")
        .eq("id", user?.id)
        .single()

      if (profileError) throw profileError

      // Load availability from database, or initialize with defaults if not set
      if (profile?.availability && typeof profile.availability === 'object') {
        setAvailability(profile.availability)
      } else {
        // Initialize default availability (9 AM - 5 PM on weekdays) only if not in database
        const defaultAvailability: any = {}
        DAYS_OF_WEEK.forEach((day) => {
          defaultAvailability[day] = {
            enabled: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].includes(day),
            start: "09:00",
            end: "17:00",
          }
        })
        setAvailability(defaultAvailability)
      }
      
      // Check operator_status for availability
      setIsAvailable(profile?.operator_status === "available" || profile?.operator_status === null)
    } catch (error: any) {
      console.error("Error loading availability:", error)
      toast({
        title: "Error",
        description: "Failed to load availability",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      setIsSaving(true)

      const { error } = await supabase
        .from("operator_profiles")
        .update({
          availability: availability,
          operator_status: isAvailable ? "available" : "unavailable",
        })
        .eq("id", user?.id)

      if (error) throw error

      toast({
        title: "Success",
        description: "Availability updated successfully",
      })
    } catch (error: any) {
      console.error("Error saving availability:", error)
      toast({
        title: "Error",
        description: "Failed to save availability",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const toggleDay = (day: string) => {
    setAvailability({
      ...availability,
      [day]: {
        ...availability[day],
        enabled: !availability[day]?.enabled,
      },
    })
  }

  const updateTimeSlot = (day: string, field: "start" | "end", value: string) => {
    setAvailability({
      ...availability,
      [day]: {
        ...availability[day],
        [field]: value,
      },
    })
  }

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading availability...</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Availability</h1>
            <p className="text-muted-foreground">Manage your work schedule and availability</p>
          </div>
          <Button onClick={handleSave} disabled={isSaving}>
            <Save className="mr-2 h-4 w-4" />
            {isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </div>

        {/* Availability Status */}
        <Card>
          <CardHeader>
            <CardTitle>Availability Status</CardTitle>
            <CardDescription>Control whether customers can see you in search results</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label htmlFor="available-toggle" className="text-base font-medium">
                  Currently Available for Work
                </Label>
                <p className="text-sm text-muted-foreground">
                  {isAvailable
                    ? "You are visible to customers and can receive job requests"
                    : "You are hidden from search results and won't receive new job requests"}
                </p>
              </div>
              <Switch id="available-toggle" checked={isAvailable} onCheckedChange={setIsAvailable} />
            </div>
          </CardContent>
        </Card>

        {/* Weekly Schedule */}
        <Card>
          <CardHeader>
            <CardTitle>Weekly Schedule</CardTitle>
            <CardDescription>Set your working hours for each day of the week</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {DAYS_OF_WEEK.map((day) => {
              const daySchedule = availability[day] || { enabled: false, start: "09:00", end: "17:00" }
              return (
                <div key={day} className="flex items-center gap-4 p-4 rounded-lg border">
                  <div className="flex items-center gap-3 w-32">
                    <Switch checked={daySchedule.enabled} onCheckedChange={() => toggleDay(day)} />
                    <Label className="font-medium">{day}</Label>
                  </div>

                  {daySchedule.enabled ? (
                    <div className="flex items-center gap-3 flex-1">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <Select
                          value={daySchedule.start}
                          onValueChange={(value) => updateTimeSlot(day, "start", value)}
                        >
                          <SelectTrigger className="w-28">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {TIME_SLOTS.map((time) => (
                              <SelectItem key={time} value={time}>
                                {time}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <span className="text-muted-foreground">to</span>

                      <Select value={daySchedule.end} onValueChange={(value) => updateTimeSlot(day, "end", value)}>
                        <SelectTrigger className="w-28">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TIME_SLOTS.map((time) => (
                            <SelectItem key={time} value={time}>
                              {time}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Badge variant="outline" className="ml-auto">
                        {calculateHours(daySchedule.start, daySchedule.end)} hours
                      </Badge>
                    </div>
                  ) : (
                    <span className="text-muted-foreground flex-1">Not available</span>
                  )}
                </div>
              )
            })}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => {
                const weekdaysSchedule: any = {}
                DAYS_OF_WEEK.forEach((day) => {
                  weekdaysSchedule[day] = {
                    enabled: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].includes(day),
                    start: "09:00",
                    end: "17:00",
                  }
                })
                setAvailability(weekdaysSchedule)
                toast({
                  title: "Applied",
                  description: "Set to Monday-Friday, 9 AM - 5 PM",
                })
              }}
            >
              <Calendar className="mr-2 h-4 w-4" />
              Standard Weekdays (9 AM - 5 PM)
            </Button>

            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => {
                const fullSchedule: any = {}
                DAYS_OF_WEEK.forEach((day) => {
                  fullSchedule[day] = {
                    enabled: true,
                    start: "08:00",
                    end: "18:00",
                  }
                })
                setAvailability(fullSchedule)
                toast({
                  title: "Applied",
                  description: "Set to all days, 8 AM - 6 PM",
                })
              }}
            >
              <Calendar className="mr-2 h-4 w-4" />
              Full Week (8 AM - 6 PM)
            </Button>

            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => {
                const clearSchedule: any = {}
                DAYS_OF_WEEK.forEach((day) => {
                  clearSchedule[day] = {
                    enabled: false,
                    start: "09:00",
                    end: "17:00",
                  }
                })
                setAvailability(clearSchedule)
                toast({
                  title: "Cleared",
                  description: "All days disabled",
                })
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Clear All
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}

function calculateHours(start: string, end: string): number {
  const [startHour] = start.split(":").map(Number)
  const [endHour] = end.split(":").map(Number)
  return endHour - startHour
}
