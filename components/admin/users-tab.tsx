"use client"

import { useEffect, useState, useMemo } from "react"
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
import {
  CheckCircle,
  Trash2,
  Clock,
  Trees,
  Edit,
  Eye,
  Ban,
  UserPlus,
  Search,
  Filter,
  X,
} from "lucide-react"

interface UserWithProfile {
  id: string
  email: string
  first_name: string
  last_name: string
  phone: string | null
  location: string | null
  status: string
  role: "admin" | "operator" | "customer"
  bio: string | null
  full_name: string | null
  created_at: string
  // Operator profile fields
  operator_profile?: {
    id: string
    years_of_experience: number | null
    machines: string[] | null
    specialization: string[] | null
    hourly_rate: number | null
    operator_status: string | null
    rating: number | null
    total_jobs_completed: number | null
    approved: boolean | null
    certifications: string[] | null
  }
  // Customer profile fields
  customer_profile?: {
    id: string
    company_name: string | null
    business_type: string | null
  }
}

export function UsersTab() {
  const supabase = createBrowserClient()
  const [users, setUsers] = useState<UserWithProfile[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [viewUser, setViewUser] = useState<UserWithProfile | null>(null)
  const [editUser, setEditUser] = useState<UserWithProfile | null>(null)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  
  // Filters
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [approvedFilter, setApprovedFilter] = useState<string>("all")
  
  // Form states
  const [editForm, setEditForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    location: "",
    status: "active",
    bio: "",
    // Operator fields
    years_of_experience: 0,
    hourly_rate: 0,
    operator_status: "available",
    // Customer fields
    company_name: "",
    business_type: "",
  })

  const [createForm, setCreateForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    phone: "",
    location: "",
    role: "customer" as "operator" | "customer",
    status: "active",
    bio: "",
    // Operator fields
    years_of_experience: 0,
    hourly_rate: 0,
    operator_status: "available",
    // Customer fields
    company_name: "",
    business_type: "",
  })

  useEffect(() => {
    loadUsers()
    setupRealTimeSubscription()
  }, [])

  const setupRealTimeSubscription = () => {
    const channel = supabase
      .channel("users_tab_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "users" }, () => {
        loadUsers()
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "operator_profiles" }, () => {
        loadUsers()
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "customer_profiles" }, () => {
        loadUsers()
      })
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }

  const loadUsers = async () => {
    setIsLoading(true)
    try {
      // Check authentication
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
      if (authError) {
        console.error("❌ Auth error in UsersTab:", authError)
      } else {
        console.log("✅ Authenticated user:", authUser?.id, authUser?.email)
        // Check user role
        const { data: userData } = await supabase
          .from("users")
          .select("role")
          .eq("id", authUser?.id)
          .single()
        console.log("✅ User role:", userData?.role)
      }

      // Fetch all users (excluding admins from management) with their profiles
      const { data: usersData, error: usersError } = await supabase
        .from("users")
        .select(`
          *,
          operator_profiles (*),
          customer_profiles (*)
        `)
        .neq("role", "admin")
        .order("created_at", { ascending: false })

      if (usersError) {
        console.error("❌ Error loading users:", usersError)
        console.error("❌ Error details:", JSON.stringify(usersError, null, 2))
        throw usersError
      }

      console.log("✅ Loaded users:", usersData?.length || 0)

      // Transform the data to match our interface
      const usersWithProfiles: UserWithProfile[] = (usersData || []).map((user: any) => {
        return {
          ...user,
          operator_profile: user.operator_profiles?.[0] || undefined,
          customer_profile: user.customer_profiles?.[0] || undefined,
        }
      })

      setUsers(usersWithProfiles)
    } catch (error) {
      console.error("❌ Error loading users:", error)
      alert(`Failed to load users: ${error instanceof Error ? error.message : 'Unknown error'}. Check console for details.`)
    } finally {
      setIsLoading(false)
    }
  }

  // Filter users based on search and filters
  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      // Search filter - search across multiple fields
      if (searchQuery) {
        const query = searchQuery.toLowerCase()
        const matchesSearch =
          user.first_name?.toLowerCase().includes(query) ||
          user.last_name?.toLowerCase().includes(query) ||
          user.email?.toLowerCase().includes(query) ||
          user.full_name?.toLowerCase().includes(query) ||
          (user.phone && user.phone.toLowerCase().includes(query)) ||
          (user.location && user.location.toLowerCase().includes(query)) ||
          (user.customer_profile?.company_name &&
            user.customer_profile.company_name.toLowerCase().includes(query)) ||
          (user.customer_profile?.business_type &&
            user.customer_profile.business_type.toLowerCase().includes(query))

        if (!matchesSearch) return false
      }

      // Role filter
      if (roleFilter !== "all" && user.role !== roleFilter) {
        return false
      }

      // Status filter
      if (statusFilter !== "all" && user.status !== statusFilter) {
        return false
      }

      // Approved filter (only for operators)
      if (approvedFilter !== "all" && user.role === "operator") {
        const isApproved = user.operator_profile?.approved ?? false
        if (approvedFilter === "approved" && !isApproved) return false
        if (approvedFilter === "pending" && isApproved) return false
      }

      return true
    })
  }, [users, searchQuery, roleFilter, statusFilter, approvedFilter])

  const handleApproveOperator = async (id: string) => {
    try {
      const { error } = await supabase
        .from("operator_profiles")
        .update({ approved: true })
        .eq("id", id)

      if (error) throw error

      await supabase.from("notifications").insert({
        user_id: id,
        title: "Application Approved",
        message: "Your operator application has been approved. You can now start accepting jobs.",
        type: "success",
      })

      loadUsers()
    } catch (error) {
      console.error("Error approving operator:", error)
      alert("Failed to approve operator")
    }
  }

  const handleBlockUser = async (id: string) => {
    try {
      const { error } = await supabase.from("users").update({ status: "blocked" }).eq("id", id)

      if (error) throw error

      await supabase.from("notifications").insert({
        user_id: id,
        title: "Account Blocked",
        message: "Your account has been blocked. Please contact support for more information.",
        type: "error",
      })

      loadUsers()
    } catch (error) {
      console.error("Error blocking user:", error)
      alert("Failed to block user")
    }
  }

  const handleUnblockUser = async (id: string) => {
    try {
      const { error } = await supabase.from("users").update({ status: "active" }).eq("id", id)

      if (error) throw error

      await supabase.from("notifications").insert({
        user_id: id,
        title: "Account Unblocked",
        message: "Your account has been unblocked. You can now access the platform.",
        type: "success",
      })

      loadUsers()
    } catch (error) {
      console.error("Error unblocking user:", error)
      alert("Failed to unblock user")
    }
  }

  const handleDeleteUser = async (id: string) => {
    if (!confirm("Are you sure you want to delete this user? This action cannot be undone.")) {
      return
    }

    try {
      const user = users.find((u) => u.id === id)
      
      // Delete profile first
      if (user?.role === "operator") {
        await supabase.from("operator_profiles").delete().eq("id", id)
      } else if (user?.role === "customer") {
        await supabase.from("customer_profiles").delete().eq("id", id)
      }

      // Delete user
      await supabase.from("users").delete().eq("id", id)
      loadUsers()
    } catch (error) {
      console.error("Error deleting user:", error)
      alert("Failed to delete user")
    }
  }

  const handleUpdateUser = async () => {
    if (!editUser) return

    try {
      // Update user
      const { error: userError } = await supabase
        .from("users")
        .update({
          first_name: editForm.first_name,
          last_name: editForm.last_name,
          email: editForm.email,
          phone: editForm.phone || null,
          location: editForm.location || null,
          status: editForm.status,
          bio: editForm.bio || null,
          full_name: `${editForm.first_name} ${editForm.last_name}`,
        })
        .eq("id", editUser.id)

      if (userError) throw userError

      // Update operator profile if exists
      if (editUser.role === "operator" && editUser.operator_profile) {
        const { error: operatorError } = await supabase
          .from("operator_profiles")
          .update({
            years_of_experience: editForm.years_of_experience,
            hourly_rate: editForm.hourly_rate,
            operator_status: editForm.operator_status,
          })
          .eq("id", editUser.id)

        if (operatorError) throw operatorError
      }

      // Update customer profile if exists
      if (editUser.role === "customer" && editUser.customer_profile) {
        const { error: customerError } = await supabase
          .from("customer_profiles")
          .update({
            company_name: editForm.company_name || null,
            business_type: editForm.business_type || null,
          })
          .eq("id", editUser.id)

        if (customerError) throw customerError
      }

      setEditUser(null)
      loadUsers()
    } catch (error) {
      console.error("Error updating user:", error)
      alert("Failed to update user")
    }
  }

  const handleCreateUser = async () => {
    try {
      const response = await fetch("/api/users/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(createForm),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Failed to create user")
      }

      setIsCreateDialogOpen(false)
      setCreateForm({
        first_name: "",
        last_name: "",
        email: "",
        password: "",
        phone: "",
        location: "",
        role: "customer",
        status: "active",
        bio: "",
        years_of_experience: 0,
        hourly_rate: 0,
        operator_status: "available",
        company_name: "",
        business_type: "",
      })
      loadUsers()
    } catch (error: any) {
      console.error("Error creating user:", error)
      alert(`Failed to create user: ${error.message}`)
    }
  }

  const openEditDialog = (user: UserWithProfile) => {
    setEditUser(user)
    setEditForm({
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      phone: user.phone || "",
      location: user.location || "",
      status: user.status,
      bio: user.bio || "",
      years_of_experience: user.operator_profile?.years_of_experience || 0,
      hourly_rate: user.operator_profile?.hourly_rate || 0,
      operator_status: user.operator_profile?.operator_status || "available",
      company_name: user.customer_profile?.company_name || "",
      business_type: user.customer_profile?.business_type || "",
    })
  }

  const clearFilters = () => {
    setSearchQuery("")
    setRoleFilter("all")
    setStatusFilter("all")
    setApprovedFilter("all")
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
          <h1 className="text-3xl font-bold">Users Management</h1>
          <p className="text-muted-foreground">Manage all operators and customers</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <UserPlus className="h-4 w-4 mr-2" />
          Create User
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="md:col-span-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, email, phone, company..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="operator">Operators</SelectItem>
                <SelectItem value="customer">Customers</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Select value={approvedFilter} onValueChange={setApprovedFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Approval" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
              {(searchQuery || roleFilter !== "all" || statusFilter !== "all" || approvedFilter !== "all") && (
                <Button variant="outline" size="icon" onClick={clearFilters}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            All Users ({filteredUsers.length})
            {filteredUsers.length !== users.length && ` of ${users.length}`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Approved</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      {user.first_name} {user.last_name}
                      {user.customer_profile?.company_name && (
                        <p className="text-xs text-muted-foreground">{user.customer_profile.company_name}</p>
                      )}
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Badge variant={user.role === "operator" ? "default" : "secondary"}>
                        {user.role}
                      </Badge>
                    </TableCell>
                    <TableCell>{user.phone || "-"}</TableCell>
                    <TableCell>
                      <Badge variant={user.status === "active" ? "default" : "destructive"}>
                        {user.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {user.role === "operator" ? (
                        user.operator_profile?.approved ? (
                          <Badge variant="default">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Approved
                          </Badge>
                        ) : (
                          <Badge variant="destructive">
                            <Clock className="h-3 w-3 mr-1" />
                            Pending
                          </Badge>
                        )
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => setViewUser(user)}>
                          <Eye className="h-3 w-3" />
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => openEditDialog(user)}>
                          <Edit className="h-3 w-3" />
                        </Button>
                        {user.role === "operator" && !user.operator_profile?.approved && (
                          <Button size="sm" onClick={() => handleApproveOperator(user.id)}>
                            <CheckCircle className="h-3 w-3" />
                          </Button>
                        )}
                        {user.status === "active" ? (
                          <Button size="sm" variant="outline" onClick={() => handleBlockUser(user.id)}>
                            <Ban className="h-3 w-3" />
                          </Button>
                        ) : (
                          <Button size="sm" onClick={() => handleUnblockUser(user.id)}>
                            <CheckCircle className="h-3 w-3" />
                          </Button>
                        )}
                        <Button size="sm" variant="destructive" onClick={() => handleDeleteUser(user.id)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* View User Dialog */}
      <Dialog open={!!viewUser} onOpenChange={(open) => !open && setViewUser(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
            <DialogDescription>Complete user information</DialogDescription>
          </DialogHeader>
          {viewUser && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Name</Label>
                  <p className="text-sm mt-1">
                    {viewUser.first_name} {viewUser.last_name}
                  </p>
                </div>
                <div>
                  <Label>Email</Label>
                  <p className="text-sm mt-1">{viewUser.email}</p>
                </div>
                <div>
                  <Label>Phone</Label>
                  <p className="text-sm mt-1">{viewUser.phone || "-"}</p>
                </div>
                <div>
                  <Label>Location</Label>
                  <p className="text-sm mt-1">{viewUser.location || "-"}</p>
                </div>
                <div>
                  <Label>Role</Label>
                  <Badge variant={viewUser.role === "operator" ? "default" : "secondary"}>
                    {viewUser.role}
                  </Badge>
                </div>
                <div>
                  <Label>Status</Label>
                  <Badge variant={viewUser.status === "active" ? "default" : "destructive"}>
                    {viewUser.status}
                  </Badge>
                </div>
                {viewUser.bio && (
                  <div className="col-span-2">
                    <Label>Bio</Label>
                    <p className="text-sm mt-1">{viewUser.bio}</p>
                  </div>
                )}
              </div>

              {/* Operator Profile Details */}
              {viewUser.role === "operator" && viewUser.operator_profile && (
                <div className="border-t pt-4 space-y-4">
                  <h3 className="font-semibold">Operator Profile</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Experience</Label>
                      <p className="text-sm mt-1">
                        {viewUser.operator_profile.years_of_experience || 0} years
                      </p>
                    </div>
                    <div>
                      <Label>Hourly Rate</Label>
                      <p className="text-sm mt-1">Le {viewUser.operator_profile.hourly_rate || 0}</p>
                    </div>
                    <div>
                      <Label>Status</Label>
                      <Badge
                        variant={
                          viewUser.operator_profile.operator_status === "available"
                            ? "default"
                            : "secondary"
                        }
                      >
                        {viewUser.operator_profile.operator_status || "N/A"}
                      </Badge>
                    </div>
                    <div>
                      <Label>Approved</Label>
                      <Badge variant={viewUser.operator_profile.approved ? "default" : "destructive"}>
                        {viewUser.operator_profile.approved ? "Yes" : "No"}
                      </Badge>
                    </div>
                    <div>
                      <Label>Jobs Completed</Label>
                      <p className="text-sm mt-1">
                        {viewUser.operator_profile.total_jobs_completed || 0}
                      </p>
                    </div>
                    <div>
                      <Label>Rating</Label>
                      <p className="text-sm mt-1">
                        {viewUser.operator_profile.rating
                          ? `${viewUser.operator_profile.rating.toFixed(1)} / 5.0`
                          : "N/A"}
                      </p>
                    </div>
                    {viewUser.operator_profile.machines &&
                      viewUser.operator_profile.machines.length > 0 && (
                        <div className="col-span-2">
                          <Label>Machines</Label>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {viewUser.operator_profile.machines.map((machine, idx) => (
                              <Badge key={idx} variant="outline">
                                {machine}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    {viewUser.operator_profile.specialization &&
                      viewUser.operator_profile.specialization.length > 0 && (
                        <div className="col-span-2">
                          <Label>Specialization</Label>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {viewUser.operator_profile.specialization.map((spec, idx) => (
                              <Badge key={idx} variant="outline">
                                {spec}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                </div>
              )}

              {/* Customer Profile Details */}
              {viewUser.role === "customer" && viewUser.customer_profile && (
                <div className="border-t pt-4 space-y-4">
                  <h3 className="font-semibold">Customer Profile</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Company Name</Label>
                      <p className="text-sm mt-1">
                        {viewUser.customer_profile.company_name || "-"}
                      </p>
                    </div>
                    <div>
                      <Label>Business Type</Label>
                      <p className="text-sm mt-1">
                        {viewUser.customer_profile.business_type || "-"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setViewUser(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={!!editUser} onOpenChange={(open) => !open && setEditUser(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>Update user information</DialogDescription>
          </DialogHeader>
          {editUser && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>First Name</Label>
                  <Input
                    value={editForm.first_name}
                    onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Last Name</Label>
                  <Input
                    value={editForm.last_name}
                    onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Location</Label>
                  <Input
                    value={editForm.location}
                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Status</Label>
                  <Select value={editForm.status} onValueChange={(value) => setEditForm({ ...editForm, status: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="blocked">Blocked</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2">
                  <Label>Bio</Label>
                  <Textarea
                    value={editForm.bio}
                    onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                    rows={3}
                  />
                </div>
              </div>

              {/* Operator-specific fields */}
              {editUser.role === "operator" && (
                <div className="border-t pt-4 space-y-4">
                  <h3 className="font-semibold">Operator Details</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Years of Experience</Label>
                      <Input
                        type="number"
                        value={editForm.years_of_experience}
                        onChange={(e) =>
                          setEditForm({ ...editForm, years_of_experience: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div>
                      <Label>Hourly Rate (Le)</Label>
                      <Input
                        type="number"
                        value={editForm.hourly_rate}
                        onChange={(e) =>
                          setEditForm({ ...editForm, hourly_rate: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div>
                      <Label>Operator Status</Label>
                      <Select
                        value={editForm.operator_status}
                        onValueChange={(value) =>
                          setEditForm({ ...editForm, operator_status: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="available">Available</SelectItem>
                          <SelectItem value="busy">Busy</SelectItem>
                          <SelectItem value="unavailable">Unavailable</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              )}

              {/* Customer-specific fields */}
              {editUser.role === "customer" && (
                <div className="border-t pt-4 space-y-4">
                  <h3 className="font-semibold">Customer Details</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Company Name</Label>
                      <Input
                        value={editForm.company_name}
                        onChange={(e) => setEditForm({ ...editForm, company_name: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>Business Type</Label>
                      <Input
                        value={editForm.business_type}
                        onChange={(e) =>
                          setEditForm({ ...editForm, business_type: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateUser}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create User Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New User</DialogTitle>
            <DialogDescription>Add a new operator or customer to the system</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Role</Label>
                <Select
                  value={createForm.role}
                  onValueChange={(value: "operator" | "customer") =>
                    setCreateForm({ ...createForm, role: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="operator">Operator</SelectItem>
                    <SelectItem value="customer">Customer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select
                  value={createForm.status}
                  onValueChange={(value) => setCreateForm({ ...createForm, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="blocked">Blocked</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>First Name *</Label>
                <Input
                  value={createForm.first_name}
                  onChange={(e) => setCreateForm({ ...createForm, first_name: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>Last Name *</Label>
                <Input
                  value={createForm.last_name}
                  onChange={(e) => setCreateForm({ ...createForm, last_name: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>Email *</Label>
                <Input
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>Password *</Label>
                <Input
                  type="password"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  value={createForm.phone}
                  onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                />
              </div>
              <div>
                <Label>Location</Label>
                <Input
                  value={createForm.location}
                  onChange={(e) => setCreateForm({ ...createForm, location: e.target.value })}
                />
              </div>
              <div className="col-span-2">
                <Label>Bio</Label>
                <Textarea
                  value={createForm.bio}
                  onChange={(e) => setCreateForm({ ...createForm, bio: e.target.value })}
                  rows={3}
                />
              </div>
            </div>

            {/* Operator-specific fields */}
            {createForm.role === "operator" && (
              <div className="border-t pt-4 space-y-4">
                <h3 className="font-semibold">Operator Details</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Years of Experience</Label>
                    <Input
                      type="number"
                      value={createForm.years_of_experience}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, years_of_experience: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <Label>Hourly Rate (Le)</Label>
                    <Input
                      type="number"
                      value={createForm.hourly_rate}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, hourly_rate: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <Label>Operator Status</Label>
                    <Select
                      value={createForm.operator_status}
                      onValueChange={(value) =>
                        setCreateForm({ ...createForm, operator_status: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="available">Available</SelectItem>
                        <SelectItem value="busy">Busy</SelectItem>
                        <SelectItem value="unavailable">Unavailable</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {/* Customer-specific fields */}
            {createForm.role === "customer" && (
              <div className="border-t pt-4 space-y-4">
                <h3 className="font-semibold">Customer Details</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Company Name</Label>
                    <Input
                      value={createForm.company_name}
                      onChange={(e) => setCreateForm({ ...createForm, company_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Business Type</Label>
                    <Input
                      value={createForm.business_type}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, business_type: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateUser}>Create User</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

