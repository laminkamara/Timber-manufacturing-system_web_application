"use client"

import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import {
  LayoutDashboard,
  Users,
  Briefcase,
  FileText,
  Settings,
  Bell,
  MessageSquare,
  LogOut,
  UserCircle,
  Calendar,
  Star,
  Search,
  ShoppingCart,
  BarChart3,
  Shield,
  TreePine,
  Menu,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { ScrollArea } from "@/components/ui/scroll-area"

interface MenuItem {
  icon: ReactNode
  label: string
  href?: string
  onClick?: () => void
  badge?: number
}

interface DashboardLayoutProps {
  children: ReactNode
  activeTab: string
  onTabChange: (tab: string) => void
  userType: "admin" | "operator" | "customer"
}

export function DashboardLayout({ children, activeTab, onTabChange, userType }: DashboardLayoutProps) {
  const { user, logout } = useAuth()
  const router = useRouter()

  const handleLogout = () => {
    logout()
    router.push("/login")
  }

  const getMenuItems = (): MenuItem[] => {
    if (userType === "admin") {
      return [
        { icon: <LayoutDashboard className="h-5 w-5" />, label: "overview", onClick: () => onTabChange("overview") },
        { icon: <Users className="h-5 w-5" />, label: "users", onClick: () => onTabChange("users") },
        { icon: <FileText className="h-5 w-5" />, label: "jobs", onClick: () => onTabChange("jobs") },
        { icon: <Shield className="h-5 w-5" />, label: "permits", onClick: () => onTabChange("permits") },
        { icon: <TreePine className="h-5 w-5" />, label: "timber", onClick: () => onTabChange("timber") },
        { icon: <BarChart3 className="h-5 w-5" />, label: "reports", onClick: () => onTabChange("reports") },
        { icon: <Bell className="h-5 w-5" />, label: "notifications", onClick: () => onTabChange("notifications") },
        { icon: <MessageSquare className="h-5 w-5" />, label: "messages", onClick: () => onTabChange("messages") },
        { icon: <Settings className="h-5 w-5" />, label: "settings", onClick: () => onTabChange("settings") },
      ]
    } else if (userType === "operator") {
      return [
        { icon: <LayoutDashboard className="h-5 w-5" />, label: "overview", onClick: () => onTabChange("overview") },
        { icon: <UserCircle className="h-5 w-5" />, label: "profile", onClick: () => onTabChange("profile") },
        { icon: <Briefcase className="h-5 w-5" />, label: "jobs", onClick: () => onTabChange("jobs") },
        { icon: <Shield className="h-5 w-5" />, label: "permits", onClick: () => onTabChange("permits") },
        { icon: <Calendar className="h-5 w-5" />, label: "availability", onClick: () => onTabChange("availability") },
        { icon: <Star className="h-5 w-5" />, label: "reviews", onClick: () => onTabChange("reviews") },
        { icon: <Bell className="h-5 w-5" />, label: "notifications", onClick: () => onTabChange("notifications") },
        { icon: <MessageSquare className="h-5 w-5" />, label: "messages", onClick: () => onTabChange("messages") },
        { icon: <Settings className="h-5 w-5" />, label: "settings", onClick: () => onTabChange("settings") },
      ]
    } else {
      return [
        { icon: <LayoutDashboard className="h-5 w-5" />, label: "overview", onClick: () => onTabChange("overview") },
        { icon: <UserCircle className="h-5 w-5" />, label: "profile", onClick: () => onTabChange("profile") },
        { icon: <Search className="h-5 w-5" />, label: "find operators", onClick: () => onTabChange("search") },
        { icon: <TreePine className="h-5 w-5" />, label: "timber catalog", onClick: () => onTabChange("timber") },
        { icon: <Briefcase className="h-5 w-5" />, label: "my jobs", onClick: () => onTabChange("jobs") },
        { icon: <Star className="h-5 w-5" />, label: "reviews", onClick: () => onTabChange("reviews") },
        { icon: <Bell className="h-5 w-5" />, label: "notifications", onClick: () => onTabChange("notifications") },
        { icon: <MessageSquare className="h-5 w-5" />, label: "messages", onClick: () => onTabChange("messages") },
        { icon: <Settings className="h-5 w-5" />, label: "settings", onClick: () => onTabChange("settings") },
      ]
    }
  }

  const menuItems = getMenuItems()

  const SidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Logo and User Info */}
      <div className="p-6 border-b">
        <div className="flex items-center gap-3 mb-4">
          <TreePine className="h-8 w-8 text-primary" />
          <div>
            <h2 className="font-bold text-lg">Timber System</h2>
            <p className="text-xs text-muted-foreground capitalize">{userType} Portal</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
          <Avatar>
            <AvatarImage src={user?.avatar || "/placeholder.svg"} />
            <AvatarFallback>
              {user?.firstName?.[0]}
              {user?.lastName?.[0]}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {menuItems.map((item) => (
            <Button
              key={item.label}
              variant={activeTab === item.label ? "secondary" : "ghost"}
              className="w-full justify-start gap-3 capitalize"
              onClick={item.onClick}
            >
              {item.icon}
              <span className="flex-1 text-left">{item.label}</span>
              {item.badge && (
                <span className="bg-primary text-primary-foreground text-xs rounded-full px-2 py-0.5">
                  {item.badge}
                </span>
              )}
            </Button>
          ))}
        </nav>
      </ScrollArea>

      {/* Logout Button */}
      <div className="p-4 border-t">
        <Button variant="outline" className="w-full justify-start gap-3 bg-transparent" onClick={handleLogout}>
          <LogOut className="h-5 w-5" />
          Logout
        </Button>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 border-r bg-card">
        <SidebarContent />
      </aside>

      {/* Mobile Header with Sidebar */}
      <div className="flex-1 flex flex-col">
        <header className="lg:hidden border-b bg-card p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TreePine className="h-6 w-6 text-primary" />
            <h1 className="font-bold">Timber System</h1>
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64">
              <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
              <SheetDescription className="sr-only">Main navigation menu for {userType} portal</SheetDescription>
              <SidebarContent />
            </SheetContent>
          </Sheet>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  )
}
