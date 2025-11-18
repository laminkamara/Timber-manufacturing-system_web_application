"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Trees } from "lucide-react"
import Link from "next/link"

export default function HomePage() {
  const { user, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && user) {
      if (user.role === "admin") {
        router.push("/admin")
      } else if (user.role === "operator") {
        router.push("/operator")
      } else if (user.role === "customer") {
        router.push("/customer")
      }
    }
  }, [user, isLoading, router])

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    )
  }

  if (user) {
    return null
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-border bg-card p-8">
        <div className="mb-8 text-center">
          <div className="mb-4 flex justify-center">
            <Trees className="h-16 w-16 text-primary" />
          </div>
          <h1 className="mb-2 font-mono text-3xl font-bold">TimberOps</h1>
          <p className="text-muted-foreground">Timber Operations Management</p>
        </div>

        <div className="space-y-4">
          <Link href="/login" className="block">
            <Button className="h-12 w-full" size="lg">
              Sign In
            </Button>
          </Link>
          <Link href="/register" className="block">
            <Button className="h-12 w-full bg-transparent" variant="outline" size="lg">
              Create Account
            </Button>
          </Link>
        </div>

        <div className="mt-6 text-center text-sm text-muted-foreground">
          <p>Professional timber operations platform</p>
        </div>
      </Card>
    </div>
  )
}
