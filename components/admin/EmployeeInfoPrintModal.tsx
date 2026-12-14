"use client";

import { useRef } from "react";
import Barcode from "react-barcode";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, X } from "lucide-react";

interface EmployeeInfoPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: any;
  department: any;
  shiftType: any;
  cycleTiming: any;
}

const formatTime = (dateStr?: string | null) => {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toISOString().slice(11, 16);
  } catch {
    return "";
  }
};

const formatDate = (d?: string | null) => {
  if (!d) return "N/A";
  try {
    return new Date(d).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "N/A";
  }
};

export function EmployeeInfoPrintModal({
  isOpen,
  onClose,
  employee,
  department,
  shiftType,
  cycleTiming,
}: EmployeeInfoPrintModalProps) {
  const printRef = useRef<HTMLDivElement>(null);

  if (!employee) return null;

  const docs = employee.documents || null;
  const hasAnyDoc = Boolean(docs?.aadhaarFront || docs?.aadhaarBack || docs?.panFront);

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((s) => s.outerHTML)
      .join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>Employee Profile - ${employee.name} (${employee.empCode})</title>
          ${styles}
          <style>
            @media print {
              @page { size: A4; margin: 14mm; }
              body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
              .no-print { display: none !important; }
              .print-break-inside-avoid { break-inside: avoid; page-break-inside: avoid; }
            }
            body { font-family: system-ui, -apple-system, sans-serif; background: #ffffff; margin: 0; padding: 12px; color: #0f172a; }
          </style>
        </head>
        <body>
          ${content.innerHTML}
          <script>
            window.onload = () => {
              setTimeout(() => {
                window.print();
                window.onafterprint = () => window.close();
              }, 250);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto p-0 gap-0">
        <DialogHeader className="p-4 sm:p-6 border-b sticky top-0 bg-white z-10 flex flex-row items-center justify-between space-y-0">
          <DialogTitle className="text-lg sm:text-xl font-bold text-slate-900">
            Employee Information Sheet (A4)
          </DialogTitle>
          <div className="flex items-center gap-2">
            <Button onClick={handlePrint} className="bg-blue-600 hover:bg-blue-700 text-white">
              <Printer className="h-4 w-4 mr-2" />
              Print / Save PDF
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        <div className="p-4 sm:p-8 bg-slate-100">
          {/* A4 Printable Sheet */}
          <div
            ref={printRef}
            className="bg-white p-6 sm:p-10 shadow-sm border border-slate-200 mx-auto max-w-[794px] text-slate-800 space-y-6"
          >
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b-2 border-slate-900 pb-4 gap-4">
              <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
                  Employee Information Sheet
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  AttendxPro Workforce Management • Generated on{" "}
                  {new Date().toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div className="flex flex-col items-end">
                <div className="bg-white border border-slate-200 rounded px-2 py-1">
                  <Barcode
                    value={employee.empCode}
                    width={1.4}
                    height={42}
                    fontSize={12}
                    margin={2}
                  />
                </div>
              </div>
            </div>

            {/* Summary Banner */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <p className="text-slate-500 uppercase font-semibold text-[10px]">Employee Name</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">{employee.name}</p>
              </div>
              <div>
                <p className="text-slate-500 uppercase font-semibold text-[10px]">Employee Code</p>
                <p className="text-sm font-mono font-bold text-blue-700 mt-0.5">{employee.empCode}</p>
              </div>
              <div>
                <p className="text-slate-500 uppercase font-semibold text-[10px]">Department</p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">{department?.name || "N/A"}</p>
              </div>
              <div>
                <p className="text-slate-500 uppercase font-semibold text-[10px]">Joining Date</p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">{formatDate(employee.joinedAt)}</p>
              </div>
            </div>

            {/* 2-Column Grid: Personal & Employment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 print-break-inside-avoid">
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 font-bold text-xs uppercase tracking-wider text-slate-700">
                  Personal Details
                </div>
                <div className="p-3.5 space-y-2 text-xs">
                  <Row label="Full Name" value={employee.name} />
                  <Row label="Mobile Number" value={employee.mobile || "N/A"} />
                  <Row label="Date of Birth" value={formatDate(employee.dob)} />
                  <Row label="Aadhaar Number" value={employee.aadhaarNumber || "N/A"} mono />
                  <Row label="PAN Number" value={employee.panNumber || "N/A"} mono />
                  <Row
                    label="Face Registration"
                    value={employee.faceData && employee.faceData.length > 0 ? "Registered" : "Pending"}
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 font-bold text-xs uppercase tracking-wider text-slate-700">
                  Employment &amp; Shift Details
                </div>
                <div className="p-3.5 space-y-2 text-xs">
                  <Row label="Department" value={department?.name || "N/A"} />
                  <Row
                    label="Shift"
                    value={
                      shiftType
                        ? `${shiftType.name} (${formatTime(shiftType.startTime)} - ${formatTime(shiftType.endTime)}, ${shiftType.totalHours} hrs)`
                        : "N/A"
                    }
                  />
                  <Row
                    label="Cycle Timing"
                    value={
                      cycleTiming
                        ? `${cycleTiming.name} (Day ${cycleTiming.startDay} to ${cycleTiming.endDay})`
                        : "N/A"
                    }
                  />
                  <Row label="Hourly Rate" value={`₹${employee.hourlyRate ?? 0} / hr`} bold />
                  <Row label="Date of Joining" value={formatDate(employee.joinedAt)} />
                </div>
              </div>
            </div>

            {/* Address & Bank Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 print-break-inside-avoid">
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 font-bold text-xs uppercase tracking-wider text-slate-700">
                  Address Information
                </div>
                <div className="p-3.5 space-y-2.5 text-xs">
                  <div>
                    <span className="text-slate-500 font-semibold block">Current Address:</span>
                    <p className="text-slate-800 mt-0.5">{employee.currentAddress || "N/A"}</p>
                  </div>
                  <div className="border-t pt-2">
                    <span className="text-slate-500 font-semibold block">Permanent Address:</span>
                    <p className="text-slate-800 mt-0.5">{employee.permanentAddress || "N/A"}</p>
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 font-bold text-xs uppercase tracking-wider text-slate-700">
                  Bank Account Details
                </div>
                <div className="p-3.5 space-y-2 text-xs">
                  <Row label="Bank Account No." value={employee.bankAccountNumber || "N/A"} mono />
                  <Row label="IFSC Code" value={employee.ifscCode || "N/A"} mono />
                </div>
              </div>
            </div>

            {/* Statutory & Deduction Configuration Table */}
            <div className="border border-slate-200 rounded-lg overflow-hidden print-break-inside-avoid">
              <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 font-bold text-xs uppercase tracking-wider text-slate-700">
                Statutory IDs &amp; Daily Deduction Configuration
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                    <th className="py-2 px-3.5 font-semibold">Component</th>
                    <th className="py-2 px-3.5 font-semibold">Registration / ID</th>
                    <th className="py-2 px-3.5 font-semibold">Status</th>
                    <th className="py-2 px-3.5 font-semibold text-right">Amount / Day</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    { name: "PF (Provident Fund)", id: employee.pfId, active: employee.pfActive, amt: employee.pfAmountPerDay },
                    { name: "ESIC", id: employee.esicId, active: employee.esicActive, amt: employee.esicAmountPerDay },
                    { name: "PT (Professional Tax)", id: employee.ptId, active: employee.ptActive, amt: employee.ptAmountPerDay },
                    { name: "WBC", id: employee.wbcId, active: employee.wbcActive, amt: employee.wbcAmountPerDay },
                    { name: "MLWF", id: employee.mlwfId, active: employee.mlwfActive, amt: employee.mlwfAmountPerDay },
                  ].map((item) => (
                    <tr key={item.name}>
                      <td className="py-2 px-3.5 font-medium text-slate-800">{item.name}</td>
                      <td className="py-2 px-3.5 font-mono text-slate-700">{item.id || "N/A"}</td>
                      <td className="py-2 px-3.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.active
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {item.active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-2 px-3.5 text-right font-semibold">₹{item.amt || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* KYC Documents Section */}
            <div className="border border-slate-200 rounded-lg overflow-hidden print-break-inside-avoid">
              <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 font-bold text-xs uppercase tracking-wider text-slate-700">
                KYC Documents (Aadhaar &amp; PAN)
              </div>
              {hasAnyDoc ? (
                <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { label: "Aadhaar Card (Front)", src: docs?.aadhaarFront },
                    { label: "Aadhaar Card (Back)", src: docs?.aadhaarBack },
                    { label: "PAN Card (Front)", src: docs?.panFront },
                  ].map((d) => (
                    <div key={d.label} className="border rounded-md p-2 bg-slate-50 flex flex-col items-center">
                      <p className="text-[11px] font-semibold text-slate-700 mb-1.5">{d.label}</p>
                      {d.src ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={d.src}
                          alt={d.label}
                          className="w-full h-36 object-contain bg-white rounded border"
                        />
                      ) : (
                        <div className="w-full h-36 flex items-center justify-center text-[11px] text-slate-400 bg-white rounded border border-dashed">
                          Not Uploaded
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-xs text-slate-500 italic">
                  No KYC documents uploaded yet.
                </div>
              )}
            </div>

            {/* Footer Signatures */}
            <div className="pt-8 grid grid-cols-2 gap-12 text-xs text-slate-600 print-break-inside-avoid">
              <div className="border-t border-slate-400 pt-2 text-center">Employee Signature</div>
              <div className="border-t border-slate-400 pt-2 text-center">Authorized Signatory / HR</div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  label,
  value,
  mono,
  bold,
}: {
  label: string;
  value: string;
  mono?: boolean;
  bold?: boolean;
}) {
  return (
    <div className="flex justify-between gap-3 border-b border-slate-100 pb-1 last:border-0 last:pb-0">
      <span className="text-slate-500 shrink-0">{label}:</span>
      <span
        className={`text-right text-slate-900 break-words ${mono ? "font-mono" : ""} ${
          bold ? "font-bold" : "font-medium"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
