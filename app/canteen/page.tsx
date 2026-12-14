"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  getCanteenEmployees,
  addDeductionEntry,
  getDeductionEntries,
  deleteDeductionEntry,
} from "@/actions/deductions";
import BarcodeScanner from "@/components/BarCode";
import SupervisorFaceScanner from "@/components/supervisor/face-scanner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Search,
  ScanBarcode,
  ScanFace,
  UtensilsCrossed,
  Coffee,
  Cookie,
  PlusCircle,
  Trash2,
  UserCheck,
  IndianRupee,
  RefreshCw,
  X,
  CheckCircle2,
} from "lucide-react";

interface CanteenEmployee {
  id: string;
  empCode: string;
  name: string;
  mobile: string;
  departmentId: string;
  department?: { id: string; name: string } | null;
  faceData?: { id: string; descriptors: any }[];
}

const PRESET_ITEMS = [
  { id: "food", label: "Food / Meal", placeholderPrice: "60", icon: UtensilsCrossed },
  { id: "snacks", label: "Snacks", placeholderPrice: "25", icon: Cookie },
  { id: "breakfast", label: "Breakfast", placeholderPrice: "40", icon: UtensilsCrossed },
  { id: "tea", label: "Tea / Coffee", placeholderPrice: "15", icon: Coffee },
  { id: "custom", label: "Custom Item", placeholderPrice: "", icon: PlusCircle },
] as const;

function playBeep(type: "success" | "error") {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = type === "success" ? 820 : 280;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    osc.type = "sine";
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // ignore audio errors
  }
}

export default function CanteenPortalPage() {
  const [employees, setEmployees] = useState<CanteenEmployee[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Employee selection modes
  const [selectMode, setSelectMode] = useState<"search" | "barcode" | "face">("search");
  const [searchQuery, setSearchQuery] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState<CanteenEmployee | null>(null);
  const [registeredFacesCount, setRegisteredFacesCount] = useState<number | null>(null);
  const [scannerTrigger, setScannerTrigger] = useState(0);

  // Canteen item entry state
  const [selectedPreset, setSelectedPreset] = useState<string>("food");
  const [customItemName, setCustomItemName] = useState("");
  const [unitPrice, setUnitPrice] = useState("60");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Filter logs
  const [showOnlySelected, setShowOnlySelected] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [empRes, logRes] = await Promise.all([
        getCanteenEmployees(),
        getDeductionEntries({ category: "canteen", limit: 80 }),
      ]);
      if (empRes.success) setEmployees(empRes.data || []);
      if (logRes.success) setLogs(logRes.data || []);
    } catch {
      toast.error("Failed to load canteen portal data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return employees.slice(0, 30);
    return employees.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.empCode.toLowerCase().includes(q) ||
        (e.department?.name || "").toLowerCase().includes(q)
    );
  }, [employees, searchQuery]);

  const selectByEmpCode = (code: string) => {
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    const found = employees.find((e) => e.empCode.toUpperCase() === cleaned);
    if (!found) {
      playBeep("error");
      toast.error(`Employee not found for code: ${cleaned}`);
      return;
    }
    setSelectedEmployee(found);
    playBeep("success");
    toast.success(`Selected ${found.name} (${found.empCode})`);
    setSelectMode("search");
  };

  const handlePresetClick = (presetId: string) => {
    setSelectedPreset(presetId);
    const found = PRESET_ITEMS.find((p) => p.id === presetId);
    if (found && presetId !== "custom") {
      setUnitPrice(found.placeholderPrice);
    } else if (presetId === "custom") {
      setUnitPrice("");
    }
  };

  const computedTotal = useMemo(() => {
    const price = parseFloat(unitPrice) || 0;
    const qty = Math.max(1, parseInt(quantity, 10) || 1);
    return Math.round(price * qty * 100) / 100;
  }, [unitPrice, quantity]);

  const handleAddCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) {
      toast.error("Please select or scan an employee first");
      return;
    }

    const preset = PRESET_ITEMS.find((p) => p.id === selectedPreset);
    const baseName =
      selectedPreset === "custom" ? customItemName.trim() : preset?.label || "Canteen Item";

    if (!baseName) {
      toast.error("Please enter the custom item name");
      return;
    }

    const price = parseFloat(unitPrice);
    const qty = Math.max(1, parseInt(quantity, 10) || 1);
    if (isNaN(price) || price <= 0) {
      toast.error("Please enter a valid price");
      return;
    }

    const finalItemName = qty > 1 ? `${baseName} x${qty}` : baseName;
    const finalAmount = Math.round(price * qty * 100) / 100;

    setSubmitting(true);
    const res = await addDeductionEntry({
      employeeId: selectedEmployee.id,
      category: "canteen",
      itemName: finalItemName,
      amount: finalAmount,
      notes: notes.trim() || undefined,
    });
    setSubmitting(false);

    if (res.success && res.data) {
      playBeep("success");
      toast.success(res.message);
      setLogs((prev) => [res.data, ...prev]);
      setQuantity("1");
      setNotes("");
      if (selectedPreset === "custom") {
        setCustomItemName("");
        setUnitPrice("");
      }
    } else {
      playBeep("error");
      toast.error(res.message || "Failed to add canteen charge");
    }
  };

  const handleDeleteLog = async (id: string) => {
    const res = await deleteDeductionEntry(id);
    if (res.success) {
      toast.success(res.message);
      setLogs((prev) => prev.filter((x) => x.id !== id));
    } else {
      toast.error(res.message);
    }
  };

  const visibleLogs = useMemo(() => {
    if (showOnlySelected && selectedEmployee) {
      return logs.filter((l) => l.employeeId === selectedEmployee.id);
    }
    return logs;
  }, [logs, showOnlySelected, selectedEmployee]);

  const todayTotal = useMemo(() => {
    const todayStr = new Date().toDateString();
    return logs
      .filter((l) => new Date(l.date).toDateString() === todayStr)
      .reduce((acc, l) => acc + Number(l.amount || 0), 0);
  }, [logs]);

  const selectedEmpTotal = useMemo(() => {
    if (!selectedEmployee) return 0;
    return logs
      .filter((l) => l.employeeId === selectedEmployee.id)
      .reduce((acc, l) => acc + Number(l.amount || 0), 0);
  }, [logs, selectedEmployee]);

  return (
    <div className="space-y-6">
      {/* Top Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Card className="bg-orange-50/70 border-orange-200">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-orange-700">Today&apos;s Canteen Total</p>
            <p className="text-2xl font-black text-orange-900 mt-1">₹{todayTotal.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card className="bg-blue-50/70 border-blue-200">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-blue-700">Total Employees</p>
            <p className="text-2xl font-black text-blue-900 mt-1">{employees.length}</p>
          </CardContent>
        </Card>
        <Card className="col-span-2 sm:col-span-1 bg-emerald-50/70 border-emerald-200">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-emerald-700">Recent Entries</p>
            <p className="text-2xl font-black text-emerald-900 mt-1">{logs.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Step 1: Select / Detect Employee */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-orange-600" />
              1. Identify Employee
            </CardTitle>

            {/* Mode Switcher */}
            <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setSelectMode("search")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  selectMode === "search"
                    ? "bg-white text-orange-600 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Search className="h-3.5 w-3.5" /> Dropdown
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectMode("barcode");
                  setScannerTrigger((c) => c + 1);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  selectMode === "barcode"
                    ? "bg-white text-orange-600 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ScanBarcode className="h-3.5 w-3.5" /> Barcode
              </button>
              <button
                type="button"
                onClick={() => setSelectMode("face")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  selectMode === "face"
                    ? "bg-white text-orange-600 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ScanFace className="h-3.5 w-3.5" /> Face Scan
                {registeredFacesCount !== null && (
                  <span className="bg-orange-100 text-orange-700 text-[10px] px-1.5 rounded-full">
                    {registeredFacesCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Selected Employee Banner */}
          {selectedEmployee && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-300">
              <div className="flex items-center gap-3 min-w-0">
                <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">{selectedEmployee.name}</div>
                  <div className="text-xs text-slate-600 flex flex-wrap gap-2 mt-0.5">
                    <span className="font-mono font-semibold">{selectedEmployee.empCode}</span>
                    <span>•</span>
                    <span>{selectedEmployee.department?.name || "No Dept"}</span>
                    <span>•</span>
                    <span className="text-orange-700 font-semibold">
                      Logged Canteen: ₹{selectedEmpTotal}
                    </span>
                  </div>
                </div>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelectedEmployee(null)}
                className="shrink-0 text-slate-500 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Mode: Search / Dropdown */}
          {selectMode === "search" && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search employee by Name, EmpCode, or Department..."
                  className="pl-9"
                />
              </div>

              {loading ? (
                <p className="text-xs text-slate-400 text-center py-4">Loading employees...</p>
              ) : (
                <div className="max-h-56 overflow-y-auto border rounded-lg divide-y bg-white">
                  {filteredEmployees.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">
                      No matching employees found.
                    </p>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const isSel = selectedEmployee?.id === emp.id;
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => setSelectedEmployee(emp)}
                          className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between hover:bg-orange-50/70 transition-colors ${
                            isSel ? "bg-orange-50 font-semibold" : ""
                          }`}
                        >
                          <div>
                            <div className="text-sm text-slate-800">{emp.name}</div>
                            <div className="text-xs text-slate-500 font-mono">
                              {emp.empCode} • {emp.department?.name || "N/A"}
                            </div>
                          </div>
                          {isSel && (
                            <Badge className="bg-orange-600 text-white text-[10px]">Selected</Badge>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* Mode: Barcode Scan */}
          {selectMode === "barcode" && (
            <div className="space-y-3">
              <div className="border rounded-lg p-2 bg-white">
                <BarcodeScanner
                  onScan={selectByEmpCode}
                  fps={10}
                  qrboxSize={280}
                  openTriggerCount={scannerTrigger}
                />
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  selectByEmpCode(manualCode);
                  setManualCode("");
                }}
                className="flex gap-2"
              >
                <Input
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  placeholder="Or type EmpCode manually..."
                />
                <Button type="submit" className="bg-orange-600 hover:bg-orange-700 text-white">
                  Find
                </Button>
              </form>
            </div>
          )}

          {/* Mode: Face Scan */}
          {selectMode === "face" && (
            <div className="border rounded-lg p-2 bg-white">
              <SupervisorFaceScanner
                onScan={selectByEmpCode}
                isProcessing={false}
                onFacesLoaded={setRegisteredFacesCount}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 2: Add Food / Snacks / Custom Canteen Item */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
            <UtensilsCrossed className="h-5 w-5 text-orange-600" />
            2. Add Food, Snacks or Custom Item
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddCharge} className="space-y-4">
            {/* Preset Quick Buttons */}
            <div>
              <Label className="text-xs uppercase text-slate-500 font-bold mb-2 block">
                Select Item Category
              </Label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {PRESET_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = selectedPreset === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handlePresetClick(item.id)}
                      className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                        active
                          ? "bg-orange-50 border-orange-500 text-orange-800 shadow-sm ring-1 ring-orange-400"
                          : "bg-white border-slate-200 text-slate-700 hover:border-orange-300"
                      }`}
                    >
                      <Icon className="h-4 w-4 text-orange-600" />
                      <span className="text-xs font-bold leading-tight">{item.label}</span>
                      {item.placeholderPrice ? (
                        <span className="text-[11px] text-slate-500">Default ₹{item.placeholderPrice}</span>
                      ) : (
                        <span className="text-[11px] text-slate-500">Enter name &amp; price</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Item Name (when Custom is chosen) */}
            {selectedPreset === "custom" && (
              <div>
                <Label>Custom Item Name *</Label>
                <Input
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                  placeholder="e.g. Cold Drink, Special Thali, Samosa, Biscuit..."
                  className="mt-1"
                  required
                />
              </div>
            )}

            {/* Price, Quantity, Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label>Price (₹) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="1"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  placeholder="Enter price"
                  className="mt-1"
                  required
                />
              </div>
              <div>
                <Label>Quantity</Label>
                <Input
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Notes (Optional)</Label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Extra roti, afternoon snack"
                  className="mt-1"
                />
              </div>
            </div>

            {/* Submit Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t">
              <div className="text-sm text-slate-600">
                Total to deduct from{" "}
                <span className="font-bold text-slate-900">
                  {selectedEmployee ? selectedEmployee.name : "selected employee"}
                </span>
                :{" "}
                <span className="text-lg font-black text-orange-700 ml-1">
                  ₹{computedTotal.toFixed(2)}
                </span>
              </div>
              <Button
                type="submit"
                disabled={submitting || !selectedEmployee}
                className="bg-orange-600 hover:bg-orange-700 text-white font-semibold px-6"
              >
                <IndianRupee className="h-4 w-4 mr-1.5" />
                {submitting ? "Adding..." : "Add to Canteen Deduction"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Step 3: Recent Canteen Entries */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <CardTitle className="text-base sm:text-lg font-bold">
            Canteen Deduction History ({visibleLogs.length})
          </CardTitle>
          <div className="flex items-center gap-2">
            {selectedEmployee && (
              <Button
                size="sm"
                variant={showOnlySelected ? "default" : "outline"}
                onClick={() => setShowOnlySelected((v) => !v)}
                className="text-xs"
              >
                {showOnlySelected ? `Showing: ${selectedEmployee.name}` : "Filter by Selected"}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={loadData}>
              <RefreshCw className="h-4 w-4 mr-1" /> Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {visibleLogs.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">No canteen entries yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">Date &amp; Time</th>
                    <th className="py-2 pr-3">Employee</th>
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3">Notes</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 text-right">Undo</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {visibleLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-xs text-slate-500">
                        {new Date(log.date).toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-800">{log.employee?.name}</div>
                        <div className="text-xs font-mono text-slate-400">
                          {log.employee?.empCode} • {log.employee?.department?.name}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-700">{log.itemName}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-500">{log.notes || "—"}</td>
                      <td className="py-2.5 pr-3 text-right font-bold text-orange-700">
                        ₹{log.amount}
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-500 hover:text-red-700 h-7 px-2"
                          onClick={() => handleDeleteLog(log.id)}
                          title="Delete & reverse deduction"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
