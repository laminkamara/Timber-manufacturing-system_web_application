"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { createBrowserClient } from "@/lib/supabase/client"
import { FileCheck, Download, Calendar, MapPin, AlertCircle, CheckCircle, Clock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { AppLayout } from "@/components/app-layout"
import { subscribeToPermits, unsubscribe } from "@/lib/realtime"
import { format } from "date-fns"
import { useToast } from "@/hooks/use-toast"
import { generatePermitPDF } from "@/lib/pdf-utils"

export default function OperatorPermitsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const [permits, setPermits] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!user || user.role !== "operator") {
      router.push("/login")
      return
    }

    loadPermits()

    // Subscribe to real-time permit updates
    const permitsChannel = subscribeToPermits((payload) => {
      if (payload.eventType === "INSERT" && payload.new.operator_id === user.id) {
        loadPermits()
        toast({
          title: "New Permit Issued",
          description: "You have received a new permit",
        })
      }
    }, `operator_id=eq.${user.id}`)

    return () => {
      unsubscribe(permitsChannel)
    }
  }, [user, router])

  const loadPermits = async () => {
    try {
      setIsLoading(true)

      const { data, error } = await supabase
        .from("permits")
        .select(`
          *,
          job_requests (
            title,
            location,
            description,
            customers:users!job_requests_customer_id_fkey (
              first_name,
              last_name
            )
          )
        `)
        .eq("operator_id", user?.id)
        .order("issue_date", { ascending: false })

      if (error) throw error

      setPermits(data || [])
    } catch (error: any) {
      console.error("Error loading permits:", error)
      toast({
        title: "Error",
        description: "Failed to load permits",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleDownloadPermit = (permit: any) => {
    try {
      const permitData = {
        permit_number: permit.permit_number,
        digital_signature: permit.digital_signature,
        issue_date: permit.issue_date || permit.issued_at,
        expiry_date: permit.expiry_date,
        status: permit.status || "active",
      }

      const jobData = {
        title: permit.job_requests?.title,
        location: permit.job_requests?.location,
        timber_category: permit.job_requests?.timber_categories?.name || "Timber",
      }

      const operatorData = {
        name: `${user?.firstName} ${user?.lastName}`,
        location: "N/A",
      }

      const customerData = {
        name: `${permit.job_requests?.customers?.first_name} ${permit.job_requests?.customers?.last_name}`,
      }

      generatePermitPDF(permitData, jobData, operatorData, customerData)

      toast({
        title: "Success",
        description: "Permit downloaded successfully",
      })
    } catch (error: any) {
      console.error("Error downloading permit:", error)
      toast({
        title: "Error",
        description: "Failed to download permit",
        variant: "destructive",
      })
    }
  }

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { variant: any; icon: any; label: string }> = {
      active: { variant: "default", icon: <CheckCircle className="h-3 w-3" />, label: "Active" },
      expired: { variant: "destructive", icon: <AlertCircle className="h-3 w-3" />, label: "Expired" },
      revoked: { variant: "secondary", icon: <Clock className="h-3 w-3" />, label: "Revoked" },
    }

    const config = statusConfig[status] || statusConfig.active

    return (
      <Badge variant={config.variant} className="gap-1">
        {config.icon}
        {config.label}
      </Badge>
    )
  }

  const isExpired = (expiryDate: string | null | undefined) => {
    if (!expiryDate) return false
    const date = new Date(expiryDate)
    if (isNaN(date.getTime())) return false
    return date < new Date()
  }

  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return "N/A"
    const date = new Date(dateString)
    if (isNaN(date.getTime())) return "Invalid Date"
    return format(date, "MMM dd, yyyy")
  }

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading permits...</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">My Permits</h1>
            <p className="text-muted-foreground">View and download your timber operation permits</p>
          </div>
          <Badge variant="outline" className="text-lg px-4 py-2">
            {permits.length} Total Permits
          </Badge>
        </div>

        {permits.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FileCheck className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Permits Yet</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Once an admin issues permits for your jobs, they will appear here. You'll be able to view and download
                them.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {permits.map((permit) => {
              const expired = isExpired(permit.expiry_date)
              const status = permit.status === "revoked" ? "revoked" : expired ? "expired" : "active"

              return (
                <Card key={permit.id} className={expired ? "opacity-75" : ""}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-lg mb-1">{permit.job_requests?.title}</CardTitle>
                        <CardDescription className="font-mono text-xs">{permit.permit_number}</CardDescription>
                      </div>
                      {getStatusBadge(status)}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span className="truncate">{permit.job_requests?.location}</span>
                      </div>

                      <div className="flex items-center gap-2 text-sm">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span>Issued: {formatDate(permit.issue_date || permit.issued_at)}</span>
                      </div>

                      <div
                        className={`flex items-center gap-2 text-sm ${
                          expired ? "text-destructive" : "text-muted-foreground"
                        }`}
                      >
                        <Calendar className="h-4 w-4" />
                        <span>Expires: {formatDate(permit.expiry_date)}</span>
                      </div>
                    </div>

                    {permit.conditions && (
                      <div className="pt-2 border-t">
                        <p className="text-xs text-muted-foreground mb-1">Conditions:</p>
                        <p className="text-sm line-clamp-2">{permit.conditions}</p>
                      </div>
                    )}

                    <div className="pt-2 border-t text-xs text-muted-foreground">
                      <p>
                        Issued by: {permit.admins?.first_name} {permit.admins?.last_name}
                      </p>
                      <p>
                        Customer: {permit.job_requests?.customers?.first_name}{" "}
                        {permit.job_requests?.customers?.last_name}
                      </p>
                    </div>

                    <Button
                      className="w-full"
                      variant={expired ? "outline" : "default"}
                      onClick={() => handleDownloadPermit(permit)}
                      disabled={status === "revoked"}
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Download Permit
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </AppLayout>
  )
}
