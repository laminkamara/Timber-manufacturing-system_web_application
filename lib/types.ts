export type UserRole = "admin" | "operator" | "customer"

export type OperatorStatus = "available" | "working" | "busy"
export type JobStatus = "pending" | "accepted" | "declined" | "in-progress" | "completed" | "cancelled"
export type PermitStatus = "active" | "expired" | "revoked"

export interface User {
  id: string
  email: string
  password: string
  role: UserRole
  createdAt: string
}

export interface Admin extends User {
  role: "admin"
  firstName: string
  lastName: string
}

export interface Operator extends User {
  role: "operator"
  firstName: string
  lastName: string
  phone: string
  yearsOfExperience: number
  machines: string[]
  portfolio: PortfolioItem[]
  availabilityCalendar: AvailabilitySlot[]
  location: string
  hourlyRate: number
  status: OperatorStatus
  rating: number
  totalJobs: number
  bio: string
  approved: boolean
  approvedAt?: string
  approvedBy?: string
  blocked: boolean
}

export interface PortfolioItem {
  id: string
  type: "image" | "video"
  url: string
  title: string
  description: string
  date: string
}

export interface AvailabilitySlot {
  date: string
  available: boolean
  notes?: string
}

export interface Customer extends User {
  role: "customer"
  firstName: string
  lastName: string
  company: string
  phone: string
  address: string
  city: string
  state: string
  zipCode: string
  blocked: boolean
}

export interface Job {
  id: string
  customerId: string
  operatorId?: string
  operatorIds: string[]
  timberCategory: string
  location: string
  description: string
  startDate: string
  endDate: string
  status: JobStatus
  budget: number
  createdAt: string
  updatedAt: string
  adminApproved: boolean
  adminApprovedBy?: string
  adminApprovedAt?: string
  adminNotes?: string
}

export interface Permit {
  id: string
  jobId: string
  operatorId: string
  customerId: string
  issuedBy: string
  issuedAt: string
  expiresAt: string
  status: PermitStatus
  permitNumber: string
  timberCategory: string
  location: string
  digitalStamp: string
  jobDetails: string
}

export interface Rating {
  id: string
  jobId: string
  operatorId: string
  customerId: string
  rating: number
  comment: string
  createdAt: string
}

export interface Notification {
  id: string
  userId: string
  title: string
  message: string
  type: "info" | "success" | "warning" | "error"
  read: boolean
  createdAt: string
  link?: string
}

export interface Message {
  id: string
  senderId: string
  receiverId: string
  jobId?: string
  content: string
  createdAt: string
  read: boolean
  flagged: boolean
}

export interface TimberCategory {
  id: string
  name: string
  description: string
  priceRange: {
    min: number
    max: number
  }
  available: boolean
  createdAt: string
}

export interface SystemReport {
  id: string
  type: "monthly" | "quarterly" | "annual"
  period: string
  totalJobs: number
  completedJobs: number
  activeOperators: number
  activeCustomers: number
  totalRevenue: number
  generatedAt: string
  generatedBy: string
}
