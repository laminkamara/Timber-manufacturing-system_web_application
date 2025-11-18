"use client"

import { useState, useEffect, lazy, Suspense } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { DashboardLayout } from "@/components/dashboard-layout"
import { Trees } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase/client"

// Lazy load tab components for better performance
const OverviewTab = lazy(() => import("@/components/admin/overview-tab").then(m => ({ default: m.OverviewTab })))
const UsersTab = lazy(() => import("@/components/admin/users-tab").then(m => ({ default: m.UsersTab })))
const JobsTab = lazy(() => import("@/components/admin/jobs-tab").then(m => ({ default: m.JobsTab })))
const PermitsTab = lazy(() => import("@/components/admin/permits-tab").then(m => ({ default: m.PermitsTab })))
const TimberTab = lazy(() => import("@/components/admin/timber-tab").then(m => ({ default: m.TimberTab })))
const ReportsTab = lazy(() => import("@/components/admin/reports-tab").then(m => ({ default: m.ReportsTab })))
const MessagesTab = lazy(() => import("@/components/admin/messages-tab").then(m => ({ default: m.MessagesTab })))
const NotificationsTab = lazy(() => import("@/components/admin/notifications-tab").then(m => ({ default: m.NotificationsTab })))

// Loading fallback component
function TabLoader() {
  return (
    <div className="flex items-center justify-center py-12">
      <Trees className="h-8 w-8 animate-pulse text-primary" />
    </div>
  )
}

export default function AdminDashboard() {
  const { user } = useAuth()
  const router = useRouter()
  const supabase = createBrowserClient()
  const [activeTab, setActiveTab] = useState("overview")
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!user) {
      router.push("/login")
      return
    }

    if (user.role !== "admin") {
      router.push(`/${user.role}`)
      return
    }

    setIsLoading(false)
  }, [user, router])

  const handleApproveOperator = async (userId: string) => {
    try {
      const { error } = await supabase
        .from("operator_profiles")
        .update({
          approved: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId)

      if (error) throw error

      // Create notification
      await supabase.from("notifications").insert({
        user_id: userId,
        title: "Application Approved",
        message: "Congratulations! Your operator application has been approved. You can now start accepting jobs.",
        type: "success",
      })
    } catch (error) {
      console.error("Error approving operator:", error)
      alert("Failed to approve operator")
    }
  }

  const handleDeclineOperator = async (userId: string) => {
    if (!confirm("Are you sure you want to decline this operator application?")) {
      return
    }

    try {
      // Create notification before deleting
      await supabase.from("notifications").insert({
        user_id: userId,
        title: "Application Declined",
        message: "Unfortunately, your operator application has been declined. Please contact support for more information.",
        type: "error",
      })

      // Delete operator profile
      await supabase.from("operator_profiles").delete().eq("id", userId)

      // Delete user
      const { error } = await supabase.from("users").delete().eq("id", userId)

      if (error) throw error
    } catch (error) {
      console.error("Error declining operator:", error)
      alert("Failed to decline operator")
    }
  }

  if (isLoading || !user || user.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Trees className="h-12 w-12 animate-pulse text-primary" />
      </div>
    )
  }

  const renderTab = () => {
    switch (activeTab) {
      case "overview":
        return <OverviewTab onApproveOperator={handleApproveOperator} onDeclineOperator={handleDeclineOperator} />
      case "users":
        return <UsersTab />
      case "jobs":
        return <JobsTab />
      case "permits":
        return <PermitsTab />
      case "timber":
        return <TimberTab />
      case "reports":
        return <ReportsTab />
      case "messages":
        return <MessagesTab />
      case "notifications":
        return <NotificationsTab />
      default:
        return <OverviewTab onApproveOperator={handleApproveOperator} onDeclineOperator={handleDeclineOperator} />
    }
  }

  return (
    <DashboardLayout activeTab={activeTab} onTabChange={setActiveTab} userType="admin">
      <Suspense fallback={<TabLoader />}>
        {renderTab()}
      </Suspense>
    </DashboardLayout>
  )
}
