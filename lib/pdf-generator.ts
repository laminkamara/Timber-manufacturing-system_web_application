// Types for PDF generation
interface PermitData {
  permitNumber: string
  digitalStamp: string
  issuedAt: string
  expiresAt: string
  status: string
  timberCategory: string
  location: string
}

interface OperatorData {
  name: string
  email: string
  phone: string
  location: string
  experience: string
  rating: number
}

interface CustomerData {
  name: string
  company: string
  email: string
  phone: string
}

interface JobData {
  startDate: string
  endDate: string
  budget: number
  description: string
}

export async function generatePermitPDF(
  permit: PermitData,
  operator: OperatorData,
  customer: CustomerData,
  job: JobData,
): Promise<Blob> {
  // Using jsPDF for client-side PDF generation
  const { jsPDF } = await import("jspdf")
  const doc = new jsPDF()

  // Set up colors
  const primaryColor = [0, 0, 0] // Black
  const accentColor = [100, 100, 100] // Gray

  // Header
  doc.setFillColor(240, 240, 240)
  doc.rect(0, 0, 210, 40, "F")

  // Logo/Title
  doc.setFontSize(24)
  doc.setFont("helvetica", "bold")
  doc.text("TIMBER OPERATION PERMIT", 105, 20, { align: "center" })

  doc.setFontSize(10)
  doc.setFont("helvetica", "normal")
  doc.text("TimberOps Management System", 105, 28, { align: "center" })

  // Permit Number
  doc.setFontSize(12)
  doc.setFont("helvetica", "bold")
  doc.text(`Permit No: ${permit.permitNumber}`, 105, 35, { align: "center" })

  // Digital Stamp
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(2)
  doc.circle(185, 20, 15, "S")
  doc.setFontSize(8)
  doc.text("APPROVED", 185, 18, { align: "center" })
  doc.text("DIGITAL", 185, 23, { align: "center" })

  // Permit Details Section
  let yPos = 55

  doc.setFontSize(14)
  doc.setFont("helvetica", "bold")
  doc.text("PERMIT DETAILS", 20, yPos)
  yPos += 10

  doc.setFontSize(10)
  doc.setFont("helvetica", "normal")

  const details = [
    ["Issue Date:", new Date(permit.issuedAt).toLocaleDateString()],
    ["Expiry Date:", new Date(permit.expiresAt).toLocaleDateString()],
    ["Status:", permit.status.toUpperCase()],
    ["Timber Category:", permit.timberCategory],
    ["Location:", permit.location],
  ]

  details.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold")
    doc.text(label, 20, yPos)
    doc.setFont("helvetica", "normal")
    doc.text(value, 70, yPos)
    yPos += 7
  })

  // Operator Information
  yPos += 5
  doc.setFontSize(14)
  doc.setFont("helvetica", "bold")
  doc.text("OPERATOR INFORMATION", 20, yPos)
  yPos += 10

  doc.setFontSize(10)
  doc.setFont("helvetica", "normal")

  const operatorInfo = [
    ["Name:", operator.name],
    ["Email:", operator.email],
    ["Phone:", operator.phone],
    ["Location:", operator.location],
    ["Experience:", operator.experience],
    ["Rating:", `${operator.rating.toFixed(1)} / 5.0`],
  ]

  operatorInfo.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold")
    doc.text(label, 20, yPos)
    doc.setFont("helvetica", "normal")
    doc.text(value, 70, yPos)
    yPos += 7
  })

  // Customer Information
  yPos += 5
  doc.setFontSize(14)
  doc.setFont("helvetica", "bold")
  doc.text("CUSTOMER INFORMATION", 20, yPos)
  yPos += 10

  doc.setFontSize(10)
  doc.setFont("helvetica", "normal")

  const customerInfo = [
    ["Name:", customer.name],
    ["Company:", customer.company],
    ["Email:", customer.email],
    ["Phone:", customer.phone],
  ]

  customerInfo.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold")
    doc.text(label, 20, yPos)
    doc.setFont("helvetica", "normal")
    doc.text(value, 70, yPos)
    yPos += 7
  })

  // Job Details
  yPos += 5
  doc.setFontSize(14)
  doc.setFont("helvetica", "bold")
  doc.text("JOB DETAILS", 20, yPos)
  yPos += 10

  doc.setFontSize(10)
  doc.setFont("helvetica", "normal")

  const jobInfo = [
    ["Start Date:", new Date(job.startDate).toLocaleDateString()],
    ["End Date:", new Date(job.endDate).toLocaleDateString()],
    ["Budget:", `$${job.budget.toLocaleString()}`],
  ]

  jobInfo.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold")
    doc.text(label, 20, yPos)
    doc.setFont("helvetica", "normal")
    doc.text(value, 70, yPos)
    yPos += 7
  })

  // Description
  yPos += 3
  doc.setFont("helvetica", "bold")
  doc.text("Description:", 20, yPos)
  yPos += 5
  doc.setFont("helvetica", "normal")
  const splitDescription = doc.splitTextToSize(job.description, 170)
  doc.text(splitDescription, 20, yPos)
  yPos += splitDescription.length * 5 + 5

  // Terms and Conditions
  yPos += 5
  doc.setFontSize(12)
  doc.setFont("helvetica", "bold")
  doc.text("TERMS AND CONDITIONS", 20, yPos)
  yPos += 8

  doc.setFontSize(9)
  doc.setFont("helvetica", "normal")
  const terms = [
    "1. This permit is valid only for the specified timber category and location.",
    "2. The operator must comply with all local forestry regulations and safety standards.",
    "3. This permit must be presented upon request by authorized personnel.",
    "4. Any violation of terms may result in immediate permit revocation.",
    "5. The permit is non-transferable and valid only for the named operator.",
  ]

  terms.forEach((term) => {
    const splitTerm = doc.splitTextToSize(term, 170)
    doc.text(splitTerm, 20, yPos)
    yPos += splitTerm.length * 4 + 2
  })

  // Footer with digital signature
  yPos = 270
  doc.setDrawColor(200, 200, 200)
  doc.line(20, yPos, 190, yPos)
  yPos += 5

  doc.setFontSize(8)
  doc.setFont("helvetica", "italic")
  doc.text("This is a digitally generated permit. No physical signature required.", 105, yPos, { align: "center" })
  yPos += 4
  doc.text(`Generated on ${new Date().toLocaleString()}`, 105, yPos, { align: "center" })
  yPos += 4
  doc.text(`Digital Stamp: ${permit.digitalStamp}`, 105, yPos, { align: "center" })

  return doc.output("blob")
}

export function downloadPermitPDF(blob: Blob, permitNumber: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `Permit_${permitNumber}.pdf`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
