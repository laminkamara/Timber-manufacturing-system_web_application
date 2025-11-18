"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { createBrowserClient } from "@/lib/supabase/client"
import { Search, TreePine, Info, MapPin, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { AppLayout } from "@/components/app-layout"
import { useToast } from "@/hooks/use-toast"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

export default function CustomerTimberPage() {
  const { user } = useAuth()
  const router = useRouter()
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const [categories, setCategories] = useState<any[]>([])
  const [filteredCategories, setFilteredCategories] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!user || user.role !== "customer") {
      router.push("/login")
      return
    }
    loadTimberCategories()
  }, [user, router])

  useEffect(() => {
    if (searchQuery) {
      const filtered = categories.filter(
        (cat) =>
          cat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          cat.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
      setFilteredCategories(filtered)
    } else {
      setFilteredCategories(categories)
    }
  }, [searchQuery, categories])

  const loadTimberCategories = async () => {
    try {
      setIsLoading(true)

      const { data, error } = await supabase
        .from("timber_categories")
        .select("*")
        .order("name", { ascending: true })

      if (error) throw error

      setCategories(data || [])
      setFilteredCategories(data || [])
    } catch (error: any) {
      console.error("Error loading timber categories:", error)
      toast({
        title: "Error",
        description: "Failed to load timber catalog",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const [selectedTimber, setSelectedTimber] = useState<any>(null)

  const TimberCategoryCard = ({ category }: { category: any }) => (
    <Card 
      className="hover:shadow-lg transition-shadow cursor-pointer" 
      onClick={() => setSelectedTimber(category)}
    >
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <TreePine className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">{category.name}</CardTitle>
              {category.scientific_name && (
                <CardDescription className="text-xs italic">{category.scientific_name}</CardDescription>
              )}
            </div>
          </div>
          <Badge variant="outline">{category.type || "Timber"}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {category.photo_url && (
          <div className="relative w-full h-32 bg-muted rounded-lg overflow-hidden">
            <img
              src={category.photo_url}
              alt={category.name}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.src = "https://placehold.co/400x300/e2e8f0/64748b?text=No+Image"
              }}
            />
          </div>
        )}

        {category.description && <p className="text-sm text-muted-foreground line-clamp-2">{category.description}</p>}

        {category.common_uses && category.common_uses.length > 0 && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Common Uses:</p>
            <div className="flex flex-wrap gap-2">
              {category.common_uses.slice(0, 3).map((use: string, index: number) => (
                <Badge key={index} variant="secondary" className="text-xs">
                  {use}
                </Badge>
              ))}
              {category.common_uses.length > 3 && (
                <Badge variant="secondary" className="text-xs">
                  +{category.common_uses.length - 3} more
                </Badge>
              )}
            </div>
          </div>
        )}

        <div className="text-sm text-primary font-medium pt-2 border-t">
          Click to view details →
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
            <p className="mt-4 text-muted-foreground">Loading timber catalog...</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Timber Catalog</h1>
          <p className="text-muted-foreground">Browse available timber types and their properties</p>
        </div>

        {/* Info Card */}
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="text-sm font-medium">About This Catalog</p>
                <p className="text-sm text-muted-foreground mt-1">
                  This catalog provides detailed information about various timber types available for your projects.
                  When posting a job, you can select the appropriate timber category to help operators understand your
                  needs.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Search */}
        <Card>
          <CardContent className="pt-6">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search timber types..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">
              {filteredCategories.length} timber type{filteredCategories.length !== 1 ? "s" : ""} found
            </p>
          </div>

          {filteredCategories.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <TreePine className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No timber types found</h3>
                <p className="text-sm text-muted-foreground">Try adjusting your search query</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCategories.map((category) => (
                <TimberCategoryCard key={category.id} category={category} />
              ))}
            </div>
          )}
        </div>

        {/* Timber Detail Dialog */}
        <Dialog open={!!selectedTimber} onOpenChange={() => setSelectedTimber(null)}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            {selectedTimber && (
              <>
                <DialogHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <DialogTitle className="text-2xl">{selectedTimber.name}</DialogTitle>
                      {selectedTimber.scientific_name && (
                        <DialogDescription className="text-base italic mt-1">
                          {selectedTimber.scientific_name}
                        </DialogDescription>
                      )}
                    </div>
                    <Badge variant="outline" className="text-sm">
                      {selectedTimber.type}
                    </Badge>
                  </div>
                </DialogHeader>

                <div className="space-y-6">
                  {/* Photo */}
                  {selectedTimber.photo_url && (
                    <div className="relative w-full h-64 bg-muted rounded-lg overflow-hidden">
                      <img
                        src={selectedTimber.photo_url}
                        alt={selectedTimber.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.src = "https://placehold.co/800x400/e2e8f0/64748b?text=No+Image"
                        }}
                      />
                    </div>
                  )}

                  {/* Description */}
                  {selectedTimber.description && (
                    <div>
                      <h3 className="font-semibold mb-2">Description</h3>
                      <p className="text-muted-foreground">{selectedTimber.description}</p>
                    </div>
                  )}

                  {/* Properties */}
                  <div>
                    <h3 className="font-semibold mb-3">Properties</h3>
                    <div className="grid grid-cols-2 gap-4">
                      {selectedTimber.hardness && (
                        <div className="p-3 rounded-lg bg-muted/50">
                          <p className="text-xs text-muted-foreground mb-1">Hardness</p>
                          <p className="font-medium">{selectedTimber.hardness}</p>
                        </div>
                      )}
                      {selectedTimber.durability && (
                        <div className="p-3 rounded-lg bg-muted/50">
                          <p className="text-xs text-muted-foreground mb-1">Durability</p>
                          <p className="font-medium">{selectedTimber.durability}</p>
                        </div>
                      )}
                      {selectedTimber.color && (
                        <div className="p-3 rounded-lg bg-muted/50">
                          <p className="text-xs text-muted-foreground mb-1">Color</p>
                          <p className="font-medium">{selectedTimber.color}</p>
                        </div>
                      )}
                      {selectedTimber.grain_pattern && (
                        <div className="p-3 rounded-lg bg-muted/50">
                          <p className="text-xs text-muted-foreground mb-1">Grain Pattern</p>
                          <p className="font-medium">{selectedTimber.grain_pattern}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Common Uses */}
                  {selectedTimber.common_uses && selectedTimber.common_uses.length > 0 && (
                    <div>
                      <h3 className="font-semibold mb-3">Common Uses</h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedTimber.common_uses.map((use: string, index: number) => (
                          <Badge key={index} variant="secondary">
                            {use}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Source Region */}
                  {selectedTimber.source_region && (
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Source Region</p>
                        <p className="font-medium">{selectedTimber.source_region}</p>
                      </div>
                    </div>
                  )}

                  <Button className="w-full" onClick={() => setSelectedTimber(null)}>
                    Close
                  </Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  )
}
