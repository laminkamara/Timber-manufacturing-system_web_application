"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { createBrowserClient } from "@/lib/supabase/client"
import { Plus, Edit, Trash2, Trees, Eye, EyeOff } from "lucide-react"

interface TimberCategory {
  id: string
  name: string
  description: string
  price_per_unit: number
  unit: string
  available: boolean
  created_at: string
}

export function TimberTab() {
  const supabase = createBrowserClient()
  const [timberCategories, setTimberCategories] = useState<TimberCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [addDialog, setAddDialog] = useState(false)
  const [editDialog, setEditDialog] = useState<TimberCategory | null>(null)
  const [form, setForm] = useState({
    name: "",
    description: "",
    price_per_unit: 0,
    unit: "cubic meter",
  })

  useEffect(() => {
    loadTimberCategories()
    setupRealTimeSubscription()
  }, [])

  const setupRealTimeSubscription = () => {
    const channel = supabase
      .channel("timber_tab_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "timber_categories" }, () => {
        loadTimberCategories()
      })
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }

  const loadTimberCategories = async () => {
    setIsLoading(true)
    try {
      const { data, error } = await supabase.from("timber_categories").select("*").order("name")

      if (error) throw error
      setTimberCategories(data || [])
    } catch (error) {
      console.error("Error loading timber categories:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const resetForm = () => {
    setForm({
      name: "",
      description: "",
      price_per_unit: 0,
      unit: "cubic meter",
    })
  }

  const handleAdd = async () => {
    if (!form.name.trim()) {
      alert("Please enter a name")
      return
    }

    try {
      const { error } = await supabase.from("timber_categories").insert({
        name: form.name,
        description: form.description,
        price_per_unit: form.price_per_unit,
        unit: form.unit,
        available: true,
      })

      if (error) throw error

      setAddDialog(false)
      resetForm()
      loadTimberCategories()
    } catch (error) {
      console.error("Error adding timber category:", error)
      alert("Failed to add timber category")
    }
  }

  const handleUpdate = async () => {
    if (!editDialog) return

    try {
      const { error } = await supabase
        .from("timber_categories")
        .update({
          name: form.name,
          description: form.description,
          price_per_unit: form.price_per_unit,
          unit: form.unit,
        })
        .eq("id", editDialog.id)

      if (error) throw error

      setEditDialog(null)
      resetForm()
      loadTimberCategories()
    } catch (error) {
      console.error("Error updating timber category:", error)
      alert("Failed to update timber category")
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this timber category?")) {
      return
    }

    try {
      const { error } = await supabase.from("timber_categories").delete().eq("id", id)

      if (error) throw error
      loadTimberCategories()
    } catch (error) {
      console.error("Error deleting timber category:", error)
      alert("Failed to delete timber category")
    }
  }

  const handleToggleAvailability = async (id: string, available: boolean) => {
    try {
      const { error } = await supabase.from("timber_categories").update({ available: !available }).eq("id", id)

      if (error) throw error
      loadTimberCategories()
    } catch (error) {
      console.error("Error toggling availability:", error)
      alert("Failed to toggle availability")
    }
  }

  const openEditDialog = (timber: TimberCategory) => {
    setEditDialog(timber)
    setForm({
      name: timber.name,
      description: timber.description,
      price_per_unit: timber.price_per_unit,
      unit: timber.unit,
    })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Trees className="h-12 w-12 animate-pulse text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Timber Categories</h1>
          <p className="text-muted-foreground">Manage timber types and pricing</p>
        </div>
        <Button onClick={() => setAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Category
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {timberCategories.length === 0 ? (
          <Card className="col-span-full">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Trees className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No timber categories found</p>
              <p className="text-sm text-muted-foreground mt-1">Add your first category to get started</p>
            </CardContent>
          </Card>
        ) : (
          timberCategories.map((timber) => (
            <Card key={timber.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle>{timber.name}</CardTitle>
                    <CardDescription className="mt-2">{timber.description}</CardDescription>
                  </div>
                  <Badge variant={timber.available ? "default" : "secondary"}>
                    {timber.available ? "Available" : "Unavailable"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div>
                    <p className="text-2xl font-bold">Le {timber.price_per_unit.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">per {timber.unit}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => openEditDialog(timber)}>
                      <Edit className="h-3 w-3 mr-1" />
                      Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleToggleAvailability(timber.id, timber.available)}>
                      {timber.available ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => handleDelete(timber.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Add Timber Dialog */}
      <Dialog open={addDialog} onOpenChange={setAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Timber Category</DialogTitle>
            <DialogDescription>Create a new timber category</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Oak, Pine, Mahogany"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Description of the timber type"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Price per Unit (Le)</Label>
                <Input
                  type="number"
                  value={form.price_per_unit}
                  onChange={(e) => setForm({ ...form, price_per_unit: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label>Unit</Label>
                <Select value={form.unit} onValueChange={(value) => setForm({ ...form, unit: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cubic meter">Cubic Meter</SelectItem>
                    <SelectItem value="board foot">Board Foot</SelectItem>
                    <SelectItem value="ton">Ton</SelectItem>
                    <SelectItem value="log">Log</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAddDialog(false); resetForm(); }}>
              Cancel
            </Button>
            <Button onClick={handleAdd}>Add Category</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Timber Dialog */}
      <Dialog open={!!editDialog} onOpenChange={(open) => { if (!open) { setEditDialog(null); resetForm(); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Timber Category</DialogTitle>
            <DialogDescription>Update timber category details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Price per Unit (Le)</Label>
                <Input
                  type="number"
                  value={form.price_per_unit}
                  onChange={(e) => setForm({ ...form, price_per_unit: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label>Unit</Label>
                <Select value={form.unit} onValueChange={(value) => setForm({ ...form, unit: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cubic meter">Cubic Meter</SelectItem>
                    <SelectItem value="board foot">Board Foot</SelectItem>
                    <SelectItem value="ton">Ton</SelectItem>
                    <SelectItem value="log">Log</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditDialog(null); resetForm(); }}>
              Cancel
            </Button>
            <Button onClick={handleUpdate}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
