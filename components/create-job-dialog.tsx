"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CalendarIcon, Loader2 } from "lucide-react"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { createBrowserClient } from "@/lib/supabase/client"

interface CreateJobDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  timberCategories: any[]
  selectedOperator?: any
  onSuccess?: () => void
  customerId: string
}

export function CreateJobDialog({
  open,
  onOpenChange,
  timberCategories,
  selectedOperator,
  onSuccess,
  customerId,
}: CreateJobDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState({
    title: "",
    timberCategoryId: "",
    location: "",
    description: "",
    startDate: undefined as Date | undefined,
    endDate: undefined as Date | undefined,
    budget: "",
  })

  const supabase = createBrowserClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.title || !formData.timberCategoryId || !formData.location || !formData.description) {
      alert("Please fill in all required fields")
      return
    }

    setIsLoading(true)

    try {
      // Create job request
      const { data: jobData, error: jobError } = await supabase
        .from("job_requests")
        .insert({
          customer_id: customerId,
          title: formData.title,
          timber_category_id: formData.timberCategoryId,
          location: formData.location,
          description: formData.description,
          start_date: formData.startDate?.toISOString(),
          end_date: formData.endDate?.toISOString(),
          budget: formData.budget ? parseFloat(formData.budget) : null,
          status: "pending",
        })
        .select()
        .single()

      if (jobError) throw jobError

      // If operator is selected, assign them
      if (selectedOperator && jobData) {
        const { error: assignError } = await supabase.from("job_operators").insert({
          job_id: jobData.id,
          operator_id: selectedOperator.id,
          status: "pending",
        })

        if (assignError) throw assignError

        // Notify the operator
        await supabase.from("notifications").insert({
          user_id: selectedOperator.id,
          title: "New Job Request",
          message: `You have a new job request for ${formData.title} at ${formData.location}.`,
          type: "job_request",
          link: "/operator",
        })
      }

      // Reset form
      setFormData({
        title: "",
        timberCategoryId: "",
        location: "",
        description: "",
        startDate: undefined,
        endDate: undefined,
        budget: "",
      })

      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error("[v0] Error creating job:", error)
      alert("Failed to create job request. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Job Request</DialogTitle>
          <DialogDescription>
            {selectedOperator
              ? `Hire ${selectedOperator.name} for your timber operation`
              : "Post a new job request for timber operators"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Job Title *</Label>
            <Input
              id="title"
              placeholder="e.g., Oak Tree Removal"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
              className="bg-background"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Timber Category *</Label>
            <Select value={formData.timberCategoryId} onValueChange={(value) => setFormData({ ...formData, timberCategoryId: value })}>
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Select timber type" />
              </SelectTrigger>
              <SelectContent>
                {timberCategories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Location *</Label>
            <Input
              id="location"
              placeholder="City, State or Full Address"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              required
              className="bg-background"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              placeholder="Describe the work required, access conditions, and any special requirements..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              required
              className="min-h-32 bg-background"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Start Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal bg-background",
                      !formData.startDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.startDate ? format(formData.startDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.startDate}
                    onSelect={(date) => setFormData({ ...formData, startDate: date })}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>End Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal bg-background",
                      !formData.endDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.endDate ? format(formData.endDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.endDate}
                    onSelect={(date) => setFormData({ ...formData, endDate: date })}
                    initialFocus
                    disabled={(date) => formData.startDate ? date < formData.startDate : false}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="budget">Budget (USD)</Label>
            <Input
              id="budget"
              type="number"
              placeholder="Enter your budget"
              value={formData.budget}
              onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
              className="bg-background"
            />
          </div>

          {selectedOperator && (
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-sm font-medium">Selected Operator</p>
              <p className="text-sm text-muted-foreground">{selectedOperator.name}</p>
              <p className="text-xs text-muted-foreground">{selectedOperator.location}</p>
            </div>
          )}

          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading} className="flex-1">
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Job Request"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
