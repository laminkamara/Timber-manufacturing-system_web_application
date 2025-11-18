"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { createBrowserClient } from "@/lib/supabase/client"
import { Download, Ban, Trees, Eye, Plus } from "lucide-react"
import { generatePermitPDF } from "@/lib/pdf-generator"

interface Permit {
  id: string
  job_id: string
  operator_id: string
  customer_id: string
  issued_by: string
  issue_date: string
  expiry_date: string
  status: string
  permit_number: string
  digital_stamp: string
  job_requests: {
    id: string
    location: string
    description: string
    timber_categories: {
      name: string
    }
  }
  operators: {
    first_name: string
    last_name: string
    email: string
  }
  customers: {
    first_name: string
    last_name: string
    email: string
  }
}

interface Operator {
  id: string
  first_name: string
  last_name: string
  email: string
}

interface Job {
  id: string
  title: string
  location: string
  customer_id: string
  timber_categories: {
    name: string
  }
}

export function PermitsTab() {
  const supabase = createBrowserClient()
  const [permits, setPermits] = useState<Permit[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [viewPermit, setViewPermit] = useState<Permit | null>(null)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [operators, setOperators] = useState<Operator[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [timberCategories, setTimberCategories] = useState<{ id: string; name: string }[]>([])
  const [customers, setCustomers] = useState<{ id: string; first_name: string; last_name: string }[]>([])
  
  const [formData, setFormData] = useState({
    operator_id: "",
    job_id: "",
    customer_id: "",
    location: "",
    timber_category_id: "",
    issue_date: new Date().toISOString().split("T")[0],
    expiry_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    description: "",
  })

  useEffect(() => {
    loadPermits()
    setupRealTimeSubscription()
    loadOperators()
    loadJobs()
    loadTimberCategories()
    loadCustomers()
  }, [])

  const loadOperators = async () => {
    try {
      const { data, error } = await supabase
        .from("operator_profiles")
        .select(`
          id,
          users!inner (
            id,
            first_name,
            last_name,
            email
          )
        `)
        .eq("approved", true)
        .eq("users.status", "active")

      if (error) throw error

      const formattedOperators = (data || []).map((op: any) => ({
        id: op.users.id,
        first_name: op.users.first_name,
        last_name: op.users.last_name,
        email: op.users.email,
      }))

      setOperators(formattedOperators)
    } catch (error) {
      console.error("Error loading operators:", error)
    }
  }

  const loadJobs = async () => {
    try {
      const { data, error } = await supabase
        .from("job_requests")
        .select(`
          id,
          title,
          location,
          customer_id,
          timber_categories (name)
        `)
        .in("status", ["pending", "approved", "in_progress"])

      if (error) throw error
      setJobs(data || [])
    } catch (error) {
      console.error("Error loading jobs:", error)
    }
  }

  const loadTimberCategories = async () => {
    try {
      const { data, error } = await supabase
        .from("timber_categories")
        .select("id, name")
        .order("name")

      if (error) throw error
      setTimberCategories(data || [])
    } catch (error) {
      console.error("Error loading timber categories:", error)
    }
  }

  const loadCustomers = async () => {
    try {
      const { data, error } = await supabase
        .from("users")
        .select("id, first_name, last_name")
        .eq("role", "customer")
        .eq("status", "active")

      if (error) throw error
      setCustomers(data || [])
    } catch (error) {
      console.error("Error loading customers:", error)
    }
  }

  const setupRealTimeSubscription = () => {
    const channel = supabase
      .channel("permits_tab_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "permits" }, () => {
        loadPermits()
      })
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }

  const loadPermits = async () => {
    setIsLoading(true)
    try {
      const { data, error } = await supabase
        .from("permits")
        .select(`
          *,
          job_requests (
            id,
            location,
            description,
            start_date,
            end_date,
            budget,
            timber_categories (name)
          ),
          operators:users!permits_operator_id_fkey (first_name, last_name, email, phone, location),
          customers:users!permits_customer_id_fkey (first_name, last_name, email, phone)
        `)
        .order("issue_date", { ascending: false })

      if (error) throw error
      setPermits(data || [])
    } catch (error) {
      console.error("Error loading permits:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleRevokePermit = async (id: string) => {
    if (!confirm("Are you sure you want to revoke this permit?")) {
      return
    }

    try {
      const { error} = await supabase.from("permits").update({ status: "revoked" }).eq("id", id)

      if (error) throw error

      // Find the permit to get operator ID
      const permit = permits.find((p) => p.id === id)
      if (permit) {
        try {
          const { error: notifError } = await supabase.from("notifications").insert({
            user_id: permit.operator_id,
            title: "Permit Revoked",
            message: `Your operation permit ${permit.permit_number} has been revoked.`,
            type: "error",
          })
          if (notifError) {
            console.error("Failed to create notification:", notifError)
          }
        } catch (notifError) {
          console.error("Failed to create notification:", notifError)
        }
      }

      loadPermits()
    } catch (error) {
      console.error("Error revoking permit:", error)
      alert("Failed to revoke permit")
    }
  }

  const handleDownloadPermit = async (permit: Permit) => {
    try {
      // All data is already loaded in the permit object with relationships
      if (!permit.operators || !permit.customers || !permit.job_requests) {
        alert("Permit data is incomplete. Please refresh the page.")
        return
      }

      // Map database data to PDF generator format
      const permitData = {
        permitNumber: permit.permit_number,
        digitalStamp: permit.digital_stamp,
        issuedAt: permit.issue_date,
        expiresAt: permit.expiry_date,
        status: permit.status,
        timberCategory: permit.job_requests?.timber_categories?.name || 'N/A',
        location: permit.job_requests?.location || permit.location,
      }

      const operatorData = {
        name: `${permit.operators.first_name} ${permit.operators.last_name}`,
        email: permit.operators.email,
        phone: permit.operators.phone || '',
        location: permit.operators.location || '',
        experience: '', // Would need to join operator_profiles
        rating: 0, // Would need to join operator_profiles
      }

      const customerData = {
        name: `${permit.customers.first_name} ${permit.customers.last_name}`,
        company: '', // Would need to join customer_profiles
        email: permit.customers.email,
        phone: permit.customers.phone || '',
      }

      const jobData = {
        startDate: permit.job_requests?.start_date || new Date().toISOString(),
        endDate: permit.job_requests?.end_date || new Date().toISOString(),
        budget: permit.job_requests?.budget || 0,
        description: permit.job_requests?.description || '',
      }

      // Generate PDF
      const blob = await generatePermitPDF(permitData, operatorData, customerData, jobData)
      
      // Download the PDF
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `Permit_${permit.permit_number}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error downloading permit PDF:", error)
      alert("Failed to download permit PDF")
    }
  }

  const handleCreatePermit = async () => {
    if (!formData.operator_id) {
      alert("Please select an operator")
      return
    }

    if (!formData.job_id) {
      alert("Please select a job")
      return
    }

    if (!formData.location) {
      alert("Please enter a location")
      return
    }

    if (!formData.customer_id) {
      alert("Please select a customer")
      return
    }

    try {
      const { data: userData } = await supabase.auth.getUser()
      const adminId = userData?.user?.id || ""

      const permitNumber = `TMS-${Date.now().toString().slice(-8)}`
      const digitalStamp = `DS-${Date.now().toString(36).toUpperCase()}`

      const permitData = {
        job_id: formData.job_id,
        operator_id: formData.operator_id,
        customer_id: formData.customer_id,
        issued_by: adminId,
        permit_number: permitNumber,
        digital_stamp: digitalStamp,
        location: formData.location,
        status: "active",
        issue_date: new Date(formData.issue_date).toISOString(),
        expiry_date: new Date(formData.expiry_date).toISOString(),
      }

      const { error } = await supabase.from("permits").insert(permitData)

      if (error) throw error

      // Send notification to operator
      try {
        const { error: notifError } = await supabase.from("notifications").insert({
          user_id: formData.operator_id,
          title: "Permit Issued",
          message: `Your operation permit ${permitNumber} has been issued. You can download it from your permits page.`,
          type: "success",
        })
        if (notifError) {
          console.error("Failed to create notification:", notifError)
        }
      } catch (notifError) {
        console.error("Failed to create notification:", notifError)
        // Don't fail the permit creation if notification fails
      }

      // Reset form
      setFormData({
        operator_id: "",
        job_id: "",
        customer_id: "",
        location: "",
        timber_category_id: "",
        issue_date: new Date().toISOString().split("T")[0],
        expiry_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        description: "",
      })

      setIsCreateDialogOpen(false)
      loadPermits()
      alert("Permit created successfully!")
    } catch (error) {
      console.error("Error creating permit:", error)
      alert("Failed to create permit")
    }
  }

  const handleJobChange = (jobId: string) => {
    const selectedJob = jobs.find((j) => j.id === jobId)
    if (selectedJob) {
      setFormData({
        ...formData,
        job_id: jobId,
        customer_id: selectedJob.customer_id,
        location: selectedJob.location,
        timber_category_id: timberCategories.find((tc) => tc.name === selectedJob.timber_categories?.name)?.id || "",
      })
    } else {
      setFormData({
        ...formData,
        job_id: "",
      })
    }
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Permits Management</h1>
          <p className="text-muted-foreground">Manage all operation permits</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Create Permit
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Permits ({permits.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Permit Number</TableHead>
                <TableHead>Timber Type</TableHead>
                <TableHead>Operator</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Expiry Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {permits.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No permits found
                  </TableCell>
                </TableRow>
              ) : (
                permits.map((permit) => (
                  <TableRow key={permit.id}>
                    <TableCell className="font-medium">{permit.permit_number}</TableCell>
                    <TableCell>{permit.job_requests?.timber_categories?.name || "-"}</TableCell>
                    <TableCell>
                      {permit.operators?.first_name} {permit.operators?.last_name}
                    </TableCell>
                    <TableCell>
                      {permit.customers?.first_name} {permit.customers?.last_name}
                    </TableCell>
                    <TableCell>{new Date(permit.issue_date).toLocaleDateString()}</TableCell>
                    <TableCell>{new Date(permit.expiry_date).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Badge variant={permit.status === "active" ? "default" : "destructive"}>
                        {permit.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => setViewPermit(permit)}>
                          <Eye className="h-3 w-3" />
                        </Button>
                        <Button size="sm" onClick={() => handleDownloadPermit(permit)}>
                          <Download className="h-3 w-3 mr-1" />
                          Download
                        </Button>
                        {permit.status === "active" && (
                          <Button size="sm" variant="destructive" onClick={() => handleRevokePermit(permit.id)}>
                            <Ban className="h-3 w-3 mr-1" />
                            Revoke
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* View Permit Dialog */}
      <Dialog open={!!viewPermit} onOpenChange={(open) => !open && setViewPermit(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Permit Details</DialogTitle>
            <DialogDescription>Complete permit information</DialogDescription>
          </DialogHeader>
          {viewPermit && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Permit Number</Label>
                  <p className="text-sm mt-1 font-mono">{viewPermit.permit_number}</p>
                </div>
                <div>
                  <Label>Digital Stamp</Label>
                  <p className="text-sm mt-1 font-mono">{viewPermit.digital_stamp}</p>
                </div>
                <div>
                  <Label>Timber Category</Label>
                  <p className="text-sm mt-1">{viewPermit.job_requests?.timber_categories?.name}</p>
                </div>
                <div>
                  <Label>Location</Label>
                  <p className="text-sm mt-1">{viewPermit.job_requests?.location}</p>
                </div>
                <div>
                  <Label>Operator</Label>
                  <p className="text-sm mt-1">
                    {viewPermit.operators?.first_name} {viewPermit.operators?.last_name}
                  </p>
                  <p className="text-xs text-muted-foreground">{viewPermit.operators?.email}</p>
                </div>
                <div>
                  <Label>Customer</Label>
                  <p className="text-sm mt-1">
                    {viewPermit.customers?.first_name} {viewPermit.customers?.last_name}
                  </p>
                  <p className="text-xs text-muted-foreground">{viewPermit.customers?.email}</p>
                </div>
                <div>
                  <Label>Issue Date</Label>
                  <p className="text-sm mt-1">{new Date(viewPermit.issue_date).toLocaleDateString()}</p>
                </div>
                <div>
                  <Label>Expiry Date</Label>
                  <p className="text-sm mt-1">{new Date(viewPermit.expiry_date).toLocaleDateString()}</p>
                </div>
                <div>
                  <Label>Status</Label>
                  <Badge variant={viewPermit.status === "active" ? "default" : "destructive"}>
                    {viewPermit.status}
                  </Badge>
                </div>
                <div className="col-span-2">
                  <Label>Job Description</Label>
                  <p className="text-sm mt-1">{viewPermit.job_requests?.description}</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => handleDownloadPermit(viewPermit!)}>
              <Download className="h-4 w-4 mr-2" />
              Download PDF
            </Button>
            <Button onClick={() => setViewPermit(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Permit Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New Permit</DialogTitle>
            <DialogDescription>Issue a new operation permit to an operator</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="operator">Operator *</Label>
              <Select value={formData.operator_id} onValueChange={(value) => setFormData({ ...formData, operator_id: value })}>
                <SelectTrigger id="operator">
                  <SelectValue placeholder="Select an operator" />
                </SelectTrigger>
                <SelectContent>
                  {operators.filter(op => op.id && op.id.trim() !== "").map((operator) => (
                    <SelectItem key={operator.id} value={operator.id}>
                      {operator.first_name} {operator.last_name} ({operator.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="job">Job *</Label>
              <Select value={formData.job_id} onValueChange={handleJobChange}>
                <SelectTrigger id="job">
                  <SelectValue placeholder="Select a job" />
                </SelectTrigger>
                <SelectContent>
                  {jobs.filter(job => job.id && job.id.trim() !== "").map((job) => (
                    <SelectItem key={job.id} value={job.id}>
                      {job.title || "Untitled Job"} - {job.location}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="customer">Customer *</Label>
              <Select 
                value={formData.customer_id} 
                onValueChange={(value) => setFormData({ ...formData, customer_id: value })}
                disabled={!!formData.job_id}
              >
                <SelectTrigger id="customer">
                  <SelectValue placeholder="Select a customer" />
                </SelectTrigger>
                <SelectContent>
                  {customers.filter(cust => cust.id && cust.id.trim() !== "").map((customer) => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customer.first_name} {customer.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formData.job_id && <p className="text-xs text-muted-foreground mt-1">Customer is automatically set from the selected job</p>}
            </div>

            <div>
              <Label htmlFor="location">Location *</Label>
              <Input
                id="location"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="Enter operation location"
              />
            </div>

            <div>
              <Label htmlFor="timber_category">Timber Category</Label>
              <Select 
                value={formData.timber_category_id || "none"} 
                onValueChange={(value) => setFormData({ ...formData, timber_category_id: value === "none" ? "" : value })}
              >
                <SelectTrigger id="timber_category">
                  <SelectValue placeholder="Select timber category (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {timberCategories.filter(cat => cat.id && cat.id.trim() !== "").map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="issue_date">Issue Date *</Label>
                <Input
                  id="issue_date"
                  type="date"
                  value={formData.issue_date}
                  onChange={(e) => setFormData({ ...formData, issue_date: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="expiry_date">Expiry Date *</Label>
                <Input
                  id="expiry_date"
                  type="date"
                  value={formData.expiry_date}
                  onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="description">Description (Optional)</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter permit description or conditions"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreatePermit}>Create Permit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
