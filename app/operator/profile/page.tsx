"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { createBrowserClient } from "@/lib/supabase/client"
import { Edit, Save, X, Upload, MapPin, DollarSign, Briefcase, Star, Award } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { AppLayout } from "@/components/app-layout"
// Machine types are now managed dynamically from operator profile
import { useToast } from "@/hooks/use-toast"

export default function OperatorProfilePage() {
  const { user } = useAuth()
  const router = useRouter()
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const [operator, setOperator] = useState<any | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [editForm, setEditForm] = useState<any>({})
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)

  useEffect(() => {
    if (!user || user.role !== "operator") {
      router.push("/login")
      return
    }
    loadOperatorData()
  }, [user, router])

  const loadOperatorData = async () => {
    try {
      setIsLoading(true)

      const { data: userData, error: userError } = await supabase
        .from("users")
        .select(`
          *,
          operator_profiles (*)
        `)
        .eq("id", user?.id)
        .single()

      if (userError) throw userError

      const profile = userData.operator_profiles
      const operatorData = {
        id: userData.id,
        firstName: userData.first_name,
        lastName: userData.last_name,
        email: userData.email,
        phone: userData.phone,
        location: userData.location,
        bio: userData.bio || "",
        hourlyRate: Number(profile?.hourly_rate) || 0,
        experience: profile?.years_of_experience || 0,
        specializations: profile?.specialization || [],
        machineTypes: profile?.machines || [],
        rating: Number(profile?.rating) || 0,
        completedJobs: profile?.total_jobs_completed || 0,
        approved: profile?.approved || false,
        status: userData.status,
      }

      setOperator(operatorData)
      setEditForm(operatorData)
    } catch (error: any) {
      console.error("Error loading operator:", error)
      toast({
        title: "Error",
        description: "Failed to load profile data",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      setIsSaving(true)

      // Update users table
      const { error: userError } = await supabase
        .from("users")
        .update({
          first_name: editForm.firstName,
          last_name: editForm.lastName,
          phone: editForm.phone,
          location: editForm.location,
        })
        .eq("id", user?.id)

      if (userError) throw userError

      // Update operator_profiles table
      const { error: profileError } = await supabase
        .from("operator_profiles")
        .update({
          hourly_rate: editForm.hourlyRate,
          years_of_experience: editForm.experience,
          specialization: editForm.specializations,
          machines: editForm.machineTypes,
        })
        .eq("id", user?.id)

      // Update users table for bio
      const { error: bioError } = await supabase
        .from("users")
        .update({
          bio: editForm.bio,
        })
        .eq("id", user?.id)

      if (bioError) throw bioError

      if (profileError) throw profileError

      setOperator(editForm)
      setIsEditing(false)

      toast({
        title: "Success",
        description: "Profile updated successfully",
      })
    } catch (error: any) {
      console.error("Error updating profile:", error)
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    setEditForm(operator)
    setIsEditing(false)
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Check file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "Error",
        description: "File size must be less than 5MB",
        variant: "destructive",
      })
      return
    }

    // Check file type
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Error",
        description: "Please upload an image file",
        variant: "destructive",
      })
      return
    }

    try {
      setIsUploadingPhoto(true)

      // Create unique filename
      const fileExt = file.name.split(".").pop()
      const fileName = `${user?.id}-${Date.now()}.${fileExt}`
      const filePath = `avatars/${fileName}`

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, {
          upsert: true,
          contentType: file.type,
        })

      if (uploadError) throw uploadError

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath)

      // Update user profile with avatar URL
      const { error: updateError } = await supabase
        .from("users")
        .update({ avatar_url: urlData.publicUrl })
        .eq("id", user?.id)

      if (updateError) throw updateError

      toast({
        title: "Success",
        description: "Profile photo updated successfully",
      })

      // Reload profile data
      await loadOperatorData()
    } catch (error: any) {
      console.error("Error uploading photo:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to upload photo",
        variant: "destructive",
      })
    } finally {
      setIsUploadingPhoto(false)
    }
  }

  // Machine types are now managed as a comma-separated input

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading profile...</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  if (!operator) {
    return (
      <AppLayout>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Profile not found</p>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-2xl">My Profile</CardTitle>
              <CardDescription>Manage your professional profile and settings</CardDescription>
            </div>
            {!isEditing ? (
              <Button onClick={() => setIsEditing(true)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Profile
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleCancel} disabled={isSaving}>
                  <X className="mr-2 h-4 w-4" />
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={isSaving}>
                  <Save className="mr-2 h-4 w-4" />
                  {isSaving ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            )}
          </CardHeader>
        </Card>

        {/* Profile Overview */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-6">
              {/* Avatar */}
              <div className="flex flex-col items-center gap-3">
                <Avatar className="h-32 w-32">
                  <AvatarFallback className="bg-primary/10 text-primary text-3xl">
                    {operator.firstName?.[0]}
                    {operator.lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                {isEditing && (
                  <>
                    <input
                      type="file"
                      id="photo-upload"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoUpload}
                      disabled={isUploadingPhoto}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById("photo-upload")?.click()}
                      disabled={isUploadingPhoto}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      {isUploadingPhoto ? "Uploading..." : "Upload Photo"}
                    </Button>
                  </>
                )}
              </div>

              {/* Profile Info */}
              <div className="flex-1 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold">
                      {operator.firstName} {operator.lastName}
                    </h2>
                    <p className="text-muted-foreground">{operator.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={operator.approved ? "default" : "secondary"}>
                      {operator.approved ? "Verified" : "Pending Approval"}
                    </Badge>
                    <Badge variant={operator.status === "active" ? "default" : "secondary"}>
                      {operator.status}
                    </Badge>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="flex items-center gap-2">
                    <Star className="h-5 w-5 text-yellow-500" />
                    <div>
                      <div className="text-2xl font-bold">{operator.rating.toFixed(1)}</div>
                      <div className="text-xs text-muted-foreground">Rating</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5 text-primary" />
                    <div>
                      <div className="text-2xl font-bold">{operator.completedJobs}</div>
                      <div className="text-xs text-muted-foreground">Jobs Done</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-green-500" />
                    <div>
                      <div className="text-2xl font-bold">{operator.experience}</div>
                      <div className="text-xs text-muted-foreground">Years Exp.</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5 text-green-600" />
                    <div>
                      <div className="text-2xl font-bold">Le {operator.hourlyRate}</div>
                      <p className="text-xs text-muted-foreground">Per hour</p>
                    </div>
                  </div>
                </div>

                {/* Specializations Display */}
                {!isEditing && operator.specializations && operator.specializations.length > 0 && (
                  <div className="pt-4 border-t">
                    <p className="text-sm font-medium mb-2">Specializations</p>
                    <div className="flex flex-wrap gap-2">
                      {operator.specializations.map((spec: string, idx: number) => (
                        <Badge key={idx} variant="outline">
                          {spec}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Machines Display */}
                {!isEditing && operator.machineTypes && operator.machineTypes.length > 0 && (
                  <div className="pt-4 border-t">
                    <p className="text-sm font-medium mb-2">Machines & Equipment</p>
                    <div className="flex flex-wrap gap-2">
                      {operator.machineTypes.map((machine: string, idx: number) => (
                        <Badge key={idx} variant="secondary">
                          {machine}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>Your contact details and basic information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  value={editForm.firstName}
                  onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                  disabled={!isEditing}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  value={editForm.lastName}
                  onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                  disabled={!isEditing}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" value={operator.email} disabled />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={editForm.phone || ""}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  disabled={!isEditing}
                  placeholder="+1 (555) 123-4567"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">Location</Label>
              <div className="relative">
                <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="location"
                  value={editForm.location || ""}
                  onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                  disabled={!isEditing}
                  className="pl-10"
                  placeholder="City, State"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Professional Details */}
        <Card>
          <CardHeader>
            <CardTitle>Professional Details</CardTitle>
            <CardDescription>Your expertise and experience</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                value={editForm.bio}
                onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                disabled={!isEditing}
                placeholder="Tell customers about your experience and expertise..."
                rows={4}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="experience">Years of Experience</Label>
                <Input
                  id="experience"
                  type="number"
                  value={editForm.experience}
                  onChange={(e) => setEditForm({ ...editForm, experience: parseInt(e.target.value) || 0 })}
                  disabled={!isEditing}
                  min="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="hourlyRate">Hourly Rate (Le)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-3 text-sm text-muted-foreground">Le</span>
                  <Input
                    id="hourlyRate"
                    type="number"
                    value={editForm.hourlyRate}
                    onChange={(e) => setEditForm({ ...editForm, hourlyRate: parseFloat(e.target.value) || 0 })}
                    disabled={!isEditing}
                    className="pl-10"
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="specializations">Specializations</Label>
              <Input
                id="specializations"
                placeholder="Enter specializations separated by commas (e.g., Hardwood Logging, Selective Cutting)"
                value={Array.isArray(editForm.specializations) ? editForm.specializations.join(", ") : editForm.specializations || ""}
                onChange={(e) => {
                  const specializations = e.target.value.split(",").map(s => s.trim()).filter(Boolean)
                  setEditForm({ ...editForm, specializations })
                }}
                disabled={!isEditing}
              />
              <p className="text-xs text-muted-foreground">
                Current specializations: {Array.isArray(editForm.specializations) && editForm.specializations.length > 0 
                  ? editForm.specializations.join(", ") 
                  : "None"}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="machineTypes">Machine Types / Equipment</Label>
              <Input
                id="machineTypes"
                placeholder="Enter machines separated by commas (e.g., Chainsaw, Skidder, Forwarder)"
                value={Array.isArray(editForm.machineTypes) ? editForm.machineTypes.join(", ") : editForm.machineTypes || ""}
                onChange={(e) => {
                  const machines = e.target.value.split(",").map(m => m.trim()).filter(Boolean)
                  setEditForm({ ...editForm, machineTypes: machines })
                }}
                disabled={!isEditing}
              />
              <p className="text-xs text-muted-foreground">
                Current machines: {Array.isArray(editForm.machineTypes) && editForm.machineTypes.length > 0 
                  ? editForm.machineTypes.join(", ") 
                  : "None"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
