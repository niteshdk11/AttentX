"use client";

import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Barcode from "react-barcode";
import html2canvas from "html2canvas";
import { useRef, useState, memo, useCallback } from "react";
import { Download, Edit, Trash2, Printer, CreditCard, Eye } from "lucide-react";
import { useRouter } from "next/navigation";
import { deleteEmployee } from "@/actions/employeeActions";
import { toast } from "sonner";
import { EmployeeInfoPrintModal } from "./EmployeeInfoPrintModal";

// Utility functions outside component to avoid recreation
const formatTime = (dateStr: string) => {
  try {
    return new Date(dateStr).toISOString().slice(11, 16);
  } catch {
    return "";
  }
};

const formatDate = (d: string) => {
  if (!d) return "N/A";
  return new Date(d).toLocaleDateString("en-IN");
};

interface EmployeeInfoCardProps {
  employee: any;
  department: any;
  shiftType: any;
  cycleTiming: any;
}

const EmployeeInfoCard = memo(function EmployeeInfoCard({
  employee,
  department,
  shiftType,
  cycleTiming,
}: EmployeeInfoCardProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [docPreview, setDocPreview] = useState<{ label: string; src: string } | null>(null);

  // ✅ SINGLE REF (correct)
  const barcodeRef = useRef<HTMLDivElement | null>(null);

  // -----------------------------------------
  // Download Barcode (same as AddEmployee)
  // -----------------------------------------
  const downloadBarcode = useCallback(async () => {
    if (!barcodeRef.current) return;

    // wait for DOM paint
    await new Promise((r) => setTimeout(r, 300));

    const canvas = await html2canvas(barcodeRef.current, {
      scale: 4,
      backgroundColor: "#ffffff",
    });

    const link = document.createElement("a");
    link.download = `${employee.empCode}_barcode.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, [employee.empCode]);

  const handleDelete = useCallback(async () => {
    setIsDeleting(true);
    try {
      const result = await deleteEmployee(employee.id);
      if (result.success) {
        toast.success("Employee and all related data deleted successfully");
        router.push("/admin/dashboard");
      } else {
        toast.error(result.message || "Failed to delete employee");
      }
    } catch (error) {
      toast.error("An error occurred while deleting the employee");
    } finally {
      setIsDeleting(false);
    }
  }, [employee.id, router]);

  return (
    <div className="space-y-6">
      {/* Header with Employee Code and Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            className="bg-blue-600 hover:bg-blue-700 text-white"
            onClick={() => setIsPrintModalOpen(true)}
          >
            <Printer className="h-4 w-4 mr-1.5" />
            Download / Print Info
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              router.push(
                `/admin/dashboard/employee/edit/${employee.id}`
              )
            }
          >
            <Edit className="h-4 w-4 mr-1" />
            Edit
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="destructive" disabled={isDeleting}>
                <Trash2 className="h-4 w-4 mr-1" />
                {isDeleting ? "Deleting..." : "Delete"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete the employee
                  record for {employee.name}.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 ">
        {/* Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Personal Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2  text-sm">
            <p><strong>Name:</strong> {employee.name}</p>
            <p><strong>Mobile:</strong> {employee.mobile}</p>
            <p><strong>Aadhaar:</strong> {employee.aadhaarNumber}</p>
            <p><strong>PAN:</strong> {employee.panNumber || "N/A"}</p>
            <p><strong>Date of Birth:</strong> {formatDate(employee.dob)}</p>
            <p><strong>Date of Joining:</strong> {formatDate(employee.joinedAt)}</p>
            <p className="border-t pt-2 mt-2">
              <strong>Face Registration:</strong>{" "}
              {employee.faceData && employee.faceData.length > 0 ? (
                <span className="text-sm text-green-600 font-medium bg-green-100 dark:bg-green-900/30 px-2 py-0.5 rounded-full">Registered</span>
              ) : (
                <span className="text-sm text-red-600 font-medium bg-red-100 dark:bg-red-900/30 px-2 py-0.5 rounded-full">Pending</span>
              )}
            </p>
          </CardContent>
        </Card>

        {/* Employment Details */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Employment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><strong>Department:</strong> {department?.name || "N/A"}</p>
            <p>
              <strong>Shift:</strong>{" "}
              {shiftType
                ? `${shiftType.name} (${formatTime(
                  shiftType.startTime
                )} - ${formatTime(shiftType.endTime)}, ${shiftType.totalHours
                } hrs)`
                : "N/A"}
            </p>
            <p>
              <strong>Cycle Timing:</strong>{" "}
              {cycleTiming
                ? `${cycleTiming.name} (Starts: ${cycleTiming.startDay})`
                : "N/A"}
            </p>
            <p><strong>Hourly Rate:</strong> ₹{employee.hourlyRate}</p>
          </CardContent>
        </Card>

        {/* Payroll Deductions Information */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Payroll Deductions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <strong>PF ID:</strong> {employee.pfId || "N/A"}{" "}
              <span className={`text-xs ml-2 ${employee.pfActive ? "text-green-600" : "text-red-600"}`}>
                ({employee.pfActive ? "Active" : "Inactive"})
              </span>
            </p>
            <p><strong>PF Amount/Day:</strong> ₹{employee.pfAmountPerDay || 0}</p>

            <p className="border-t pt-2 mt-2">
              <strong>ESIC ID:</strong> {employee.esicId || "N/A"}{" "}
              <span className={`text-xs ml-2 ${employee.esicActive ? "text-green-600" : "text-red-600"}`}>
                ({employee.esicActive ? "Active" : "Inactive"})
              </span>
            </p>
            <p><strong>ESIC Amount/Day:</strong> ₹{employee.esicAmountPerDay || 0}</p>

            <p className="border-t pt-2 mt-2">
              <strong>PT ID:</strong> {employee.ptId || "N/A"}{" "}
              <span className={`text-xs ml-2 ${employee.ptActive ? "text-green-600" : "text-red-600"}`}>
                ({employee.ptActive ? "Active" : "Inactive"})
              </span>
            </p>
            <p><strong>PT Amount/Day:</strong> ₹{employee.ptAmountPerDay || 0}</p>

            <p className="border-t pt-2 mt-2">
              <strong>WBC ID:</strong> {employee.wbcId || "N/A"}{" "}
              <span className={`text-xs ml-2 ${employee.wbcActive ? "text-green-600" : "text-red-600"}`}>
                ({employee.wbcActive ? "Active" : "Inactive"})
              </span>
            </p>
            <p><strong>WBC Amount/Day:</strong> ₹{employee.wbcAmountPerDay || 0}</p>

            <p className="border-t pt-2 mt-2">
              <strong>MLWF ID:</strong> {employee.mlwfId || "N/A"}{" "}
              <span className={`text-xs ml-2 ${employee.mlwfActive ? "text-green-600" : "text-red-600"}`}>
                ({employee.mlwfActive ? "Active" : "Inactive"})
              </span>
            </p>
            <p><strong>MLWF Amount/Day:</strong> ₹{employee.mlwfAmountPerDay || 0}</p>
          </CardContent>
        </Card>

        {/* Address Information */}
        <Card className="md:col-span-2 lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Address Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><strong>Current Address:</strong> {employee.currentAddress || "N/A"}</p>
            <p><strong>Permanent Address:</strong> {employee.permanentAddress || "N/A"}</p>
          </CardContent>
        </Card>

        {/* Bank & Salary Info */}
        <Card className="md:col-span-2 lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Bank & Salary Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p><strong>Bank Account Number:</strong> {employee.bankAccountNumber || "N/A"}</p>
            <p><strong>IFSC Code:</strong> {employee.ifscCode || "N/A"}</p>

            {/* 🔥 OFFSCREEN BARCODE (NOT hidden) */}
            <div
              ref={barcodeRef}
              className="absolute -left-[9999px] top-0 bg-white p-4"
            >
              <Barcode
                value={employee.empCode}
                width={2}
                height={100}
                fontSize={16}
              />
            </div>

            {/* DOWNLOAD BUTTON */}
            <Button size="sm" variant="outline" onClick={downloadBarcode}>
              <Download className="h-3 w-3 mr-1" />
              Download Barcode
            </Button>
          </CardContent>
        </Card>

        {/* KYC Documents Card */}
        <Card className="md:col-span-2 lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-blue-600" />
              KYC Documents (Aadhaar &amp; PAN)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { key: "aadhaarFront", label: "Aadhaar Card (Front)", src: employee.documents?.aadhaarFront },
                { key: "aadhaarBack", label: "Aadhaar Card (Back)", src: employee.documents?.aadhaarBack },
                { key: "panFront", label: "PAN Card (Front)", src: employee.documents?.panFront },
              ].map((doc) => (
                <div
                  key={doc.key}
                  className="border rounded-xl p-3 bg-slate-50/70 flex flex-col gap-2"
                >
                  <p className="text-sm font-semibold text-slate-700">{doc.label}</p>
                  {doc.src ? (
                    <>
                      <div
                        className="aspect-[16/10] w-full rounded-lg overflow-hidden border bg-white cursor-pointer group relative"
                        onClick={() => setDocPreview({ label: doc.label, src: doc.src })}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={doc.src}
                          alt={doc.label}
                          className="w-full h-full object-contain"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                          <Eye className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 text-xs h-8"
                          onClick={() => setDocPreview({ label: doc.label, src: doc.src })}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          View
                        </Button>
                        <a
                          href={doc.src}
                          download={`${employee.empCode}_${doc.key}.jpg`}
                          className="flex-1"
                        >
                          <Button size="sm" variant="secondary" className="w-full text-xs h-8">
                            <Download className="h-3.5 w-3.5 mr-1" />
                            Download
                          </Button>
                        </a>
                      </div>
                    </>
                  ) : (
                    <div className="aspect-[16/10] w-full rounded-lg border-2 border-dashed border-slate-200 bg-white flex items-center justify-center text-xs text-slate-400">
                      Not Uploaded
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Printable A4 Employee Info Modal */}
      <EmployeeInfoPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        employee={employee}
        department={department}
        shiftType={shiftType}
        cycleTiming={cycleTiming}
      />

      {/* Fullscreen Document Preview Modal */}
      <Dialog open={!!docPreview} onOpenChange={(open) => !open && setDocPreview(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{docPreview?.label}</DialogTitle>
          </DialogHeader>
          {docPreview && (
            <div className="flex justify-center bg-slate-100 rounded-lg p-2 max-h-[72vh] overflow-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={docPreview.src}
                alt={docPreview.label}
                className="max-h-[68vh] object-contain rounded"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
});

EmployeeInfoCard.displayName = "EmployeeInfoCard";

export default EmployeeInfoCard;
