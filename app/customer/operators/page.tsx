"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { createBrowserClient } from "@/lib/supabase/client"
import { Search, Star, MapPin, DollarSign, Briefcase, Award } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { AppLayout } from "@/components/app-layout"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"

export default function CustomerOperatorsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const [operators, setOperators] = useState<any[]>([])
  const [filteredOperators, setFilteredOperators] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [categories, setCategories] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!user || user.role !== "customer") {
      router.push("/login")
      return
    }
    loadOperators()
  }, [user, router])

  useEffect(() => {
    filterOperators()
  }, [searchQuery, selectedCategory, operators])

  const loadOperators = async () => {
    try {
      setIsLoading(true)

      const { data: operatorsData, error: operatorsError } = await supabase
        .from("operator_profiles")
        .select(`
          *,
          users!inner (
            id,
            email,
            first_name,
            last_name,
            location,
            status
          )
        `)
        .eq("approved", true)

      if (operatorsError) throw operatorsError

      const formattedOperators = operatorsData.map((op: any) => ({
        id: op.users.id,
        name: `${op.users.first_name} ${op.users.last_name}`,
        email: op.users.email,
        location: op.users.location || "Not specified",
        specializations: op.specialization || [],
        machineTypes: op.machines || [],
        rating: Number(op.rating) || 0,
        hourlyRate: Number(op.hourly_rate) || 0,
        experience: op.years_of_experience || 0,
        completedJobs: op.total_jobs_completed || 0,
        bio: op.users.bio || "No bio provided",
        available: op.operator_status === "available",
      }))

      setOperators(formattedOperators)

      // Extract unique specializations for filter from all operators
      const allSpecs = formattedOperators.flatMap((op: any) => op.specializations || [])
      const uniqueSpecs = Array.from(new Set(allSpecs)).filter(Boolean)
      setCategories(uniqueSpecs)
    } catch (error: any) {
      console.error("Error loading operators:", error)
      toast({
        title: "Error",
        description: "Failed to load operators",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const filterOperators = () => {
    let filtered = operators

    // Filter by search query
    if (searchQuery) {
      filtered = filtered.filter(
        (op) =>
          op.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          op.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
          op.specializations.some((spec: string) => spec.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    }

    // Filter by category
    if (selectedCategory && selectedCategory !== "all") {
      filtered = filtered.filter((op) => op.specializations.includes(selectedCategory))
    }

    setFilteredOperators(filtered)
  }

  const OperatorCard = ({ operator }: { operator: any }) => (
    <Card className="hover:shadow-lg transition-shadow">
      <CardContent className="pt-6">
        <div className="flex items-start gap-4">
          <Avatar className="h-16 w-16">
            <AvatarFallback className="bg-primary/10 text-primary text-lg">
              {operator.name.split(" ").map((n: string) => n[0]).join("")}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-lg">{operator.name}</h3>
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {operator.location}
                </p>
              </div>
              <div className="text-right">
                <div className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  <span className="font-semibold">{operator.rating.toFixed(1)}</span>
                </div>
                <Badge variant={operator.available ? "default" : "secondary"} className="mt-1">
                  {operator.available ? "Available" : "Unavailable"}
                </Badge>
              </div>
            </div>

            <p className="text-sm text-muted-foreground line-clamp-2">{operator.bio}</p>

            <div className="flex flex-wrap gap-2">
              {operator.specializations.slice(0, 3).map((spec: string) => (
                <Badge key={spec} variant="outline">
                  {spec}
                </Badge>
              ))}
              {operator.specializations.length > 3 && (
                <Badge variant="outline">+{operator.specializations.length - 3} more</Badge>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 pt-2 border-t">
              <div className="text-center">
                <div className="flex items-center justify-center gap-1">
                  <DollarSign className="h-4 w-4 text-green-600" />
                  <span className="font-semibold text-green-600">Le {operator.hourlyRate}</span>
                </div>
                <p className="text-xs text-muted-foreground">Per Hour</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1">
                  <Award className="h-4 w-4 text-primary" />
                  <span className="font-semibold">{operator.experience} yrs</span>
                </div>
                <p className="text-xs text-muted-foreground">Experience</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1">
                  <Briefcase className="h-4 w-4 text-primary" />
                  <span className="font-semibold">{operator.completedJobs}</span>
                </div>
                <p className="text-xs text-muted-foreground">Jobs Done</p>
              </div>
            </div>

            <Button className="w-full" onClick={() => router.push(`/customer/operators/${operator.id}`)}>
              View Profile
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading operators...</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Find Operators</h1>
          <p className="text-muted-foreground">Search and hire qualified timber operators</p>
        </div>

        {/* Search and Filter */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, location, or specialization..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="md:w-64">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">
              {filteredOperators.length} operator{filteredOperators.length !== 1 ? "s" : ""} found
            </p>
          </div>

          {filteredOperators.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Search className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No operators found</h3>
                <p className="text-sm text-muted-foreground">
                  Try adjusting your search criteria or check back later
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredOperators.map((operator) => (
                <OperatorCard key={operator.id} operator={operator} />
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
