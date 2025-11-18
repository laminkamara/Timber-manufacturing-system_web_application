"use client"

import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import {
  LayoutDashboard,
  Users,
  Briefcase,
  FileCheck,
  Settings,
  LogOut,
  TreePine,
  UserCircle,
  Calendar,
  Star,
  Search,
  FileText,
  Shield,
  BarChart3,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

interface MenuItem {
  icon: React.ReactNode
  label: string
  href: string
}

export function AppSidebar() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  const handleLogout = async () => {
    await logout()
    router.push("/login")
  }

  const getMenuItems = (): MenuItem[] => {
    if (user?.role === "admin") {
      return [
        { icon: <LayoutDashboard className="h-5 w-5" />, label: "Overview", href: "/admin" },
        { icon: <Users className="h-5 w-5" />, label: "Users", href: "/admin/users" },
        { icon: <Briefcase className="h-5 w-5" />, label: "Operators", href: "/admin/operators" },
        { icon: <FileText className="h-5 w-5" />, label: "Jobs", href: "/admin/jobs" },
        { icon: <Shield className="h-5 w-5" />, label: "Permits", href: "/admin/permits" },
        { icon: <TreePine className="h-5 w-5" />, label: "Timber", href: "/admin/timber" },
        { icon: <BarChart3 className="h-5 w-5" />, label: "Reports", href: "/admin/reports" },
        { icon: <Settings className="h-5 w-5" />, label: "Settings", href: "/admin/settings" },
      ]
    } else if (user?.role === "operator") {
      return [
        { icon: <LayoutDashboard className="h-5 w-5" />, label: "Dashboard", href: "/operator" },
        { icon: <UserCircle className="h-5 w-5" />, label: "Profile", href: "/operator/profile" },
        { icon: <Briefcase className="h-5 w-5" />, label: "Jobs", href: "/operator/jobs" },
        { icon: <FileCheck className="h-5 w-5" />, label: "Permits", href: "/operator/permits" },
        { icon: <Calendar className="h-5 w-5" />, label: "Availability", href: "/operator/availability" },
        { icon: <Star className="h-5 w-5" />, label: "Reviews", href: "/operator/reviews" },
        { icon: <Settings className="h-5 w-5" />, label: "Settings", href: "/operator/settings" },
      ]
    } else if (user?.role === "customer") {
      return [
        { icon: <LayoutDashboard className="h-5 w-5" />, label: "Dashboard", href: "/customer" },
        { icon: <UserCircle className="h-5 w-5" />, label: "Profile", href: "/customer/profile" },
        { icon: <Search className="h-5 w-5" />, label: "Find Operators", href: "/customer/operators" },
        { icon: <TreePine className="h-5 w-5" />, label: "Timber Catalog", href: "/customer/timber" },
        { icon: <Settings className="h-5 w-5" />, label: "Settings", href: "/customer/settings" },
      ]
    }
    return []
  }

  const menuItems = getMenuItems()

  return (
    <div className="flex h-full w-64 flex-col border-r border-border bg-card">
      {/* Logo and Brand */}
      <div className="border-b border-border p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
            <TreePine className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <h2 className="font-mono text-lg font-bold">TimberOps</h2>
            <p className="text-xs capitalize text-muted-foreground">{user?.role} Portal</p>
          </div>
        </div>

        {/* User Info */}
        <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-3">
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-primary/10 text-primary">
              {user?.firstName?.[0]}
              {user?.lastName?.[0]}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-medium">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {menuItems.map((item) => {
            const isActive = pathname === item.href || pathname?.startsWith(item.href + "/")
            return (
              <Button
                key={item.href}
                variant={isActive ? "secondary" : "ghost"}
                className={cn(
                  "w-full justify-start gap-3 font-normal",
                  isActive && "bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary"
                )}
                onClick={() => router.push(item.href)}
              >
                {item.icon}
                <span>{item.label}</span>
              </Button>
            )
          })}
        </nav>
      </ScrollArea>

      {/* Logout Button */}
      <div className="border-t border-border p-4">
        <Button
          variant="outline"
          className="w-full justify-start gap-3 bg-transparent hover:bg-destructive/10 hover:text-destructive hover:border-destructive/20"
          onClick={handleLogout}
        >
          <LogOut className="h-5 w-5" />
          <span>Logout</span>
        </Button>
      </div>
    </div>
  )
}
