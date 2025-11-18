"use client"

import { AppSidebar } from "./app-sidebar"
import { NotificationCenter } from "./notification-center"
import { MessageCenter } from "./message-center"
import { useAuth } from "@/contexts/auth-context"
import { Menu, TreePine } from "lucide-react"
import { Button } from "./ui/button"
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "./ui/sheet"

interface AppLayoutProps {
  children: React.ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user } = useAuth()

  if (!user) return null

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop Sidebar - Fixed */}
      <aside className="hidden lg:block">
        <AppSidebar />
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Header - Fixed */}
        <header className="flex h-16 items-center justify-between border-b border-border bg-card px-6">
          {/* Mobile Menu Button */}
          <div className="flex items-center gap-4 lg:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
                <SheetDescription className="sr-only">Main navigation menu</SheetDescription>
                <AppSidebar />
              </SheetContent>
            </Sheet>
            <div className="flex items-center gap-2">
              <TreePine className="h-6 w-6 text-primary" />
              <span className="font-mono font-bold">TimberOps</span>
            </div>
          </div>

          {/* Desktop Title */}
          <div className="hidden lg:block">
            <h1 className="text-xl font-semibold">
              Welcome back, {user.firstName}!
            </h1>
            <p className="text-sm text-muted-foreground">
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>

          {/* Header Actions */}
          <div className="flex items-center gap-2">
            <NotificationCenter userId={user.id} />
            <MessageCenter userId={user.id} userName={`${user.firstName} ${user.lastName}`} />
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-6">{children}</div>
        </main>
      </div>
    </div>
  )
}
