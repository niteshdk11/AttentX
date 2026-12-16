"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  getSupervisorDeductionEmployees,
  addDeductionEntry,
  getDeductionEntries,
  deleteDeductionEntry,
  DeductionCategoryType,
} from "@/actions/deductions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import EmployeeCodeSelector from "@/components/employee-code-selector";
import {
  Search,
  IndianRupee,
  Footprints,
  UtensilsCrossed,
  Wallet,
  PlusCircle,
  Trash2,
  RefreshCw,
  CheckCircle2,
  X,
} from "lucide-react";

interface ManagedEmployee {
  id: string;
  empCode: string;
  name: string;
  mobile: string;
  departmentId: string;
  department?: { id: string; name: string } | null;
}

const CATEGORIES: {
  id: DeductionCategoryType;
  label: string;
  defaultItem: string;
  description: string;
  color: string;
  icon: React.ElementType;
}[] = [
  {
    id: "shoes",
    label: "Shoes",
    defaultItem: "Safety Shoes",
    description: "Footwear / safety shoes deduction",
    color: "bg-blue-50 border-blue-400 text-blue-800",
    icon: Footprints,
  },
  {
    id: "canteen",
    label: "Canteen",
    defaultItem: "Canteen Food / Snacks",
    description: "Food, tea & snacks charges",
    color: "bg-orange-50 border-orange-400 text-orange-800",
    icon: UtensilsCrossed,
  },
  {
    id: "advance",
    label: "Advance Payment",
    defaultItem: "Cash Advance",
    description: "Salary advance given to employee",
    color: "bg-purple-50 border-purple-400 text-purple-800",
    icon: Wallet,
  },
  {
    id: "other",
    label: "Other Deduction",
    defaultItem: "",
    description: "Custom deduction (uniform, helmet, etc.)",
    color: "bg-slate-100 border-slate-400 text-slate-800",
    icon: PlusCircle,
  },
];

const CATEGORY_BADGE: Record<string, string> = {
  shoes: "bg-blue-100 text-blue-700",
  canteen: "bg-orange-100 text-orange-700",
  advance: "bg-purple-100 text-purple-700",
  other: "bg-slate-200 text-slate-700",
};

export default function SupervisorDeductionsPage() {
  const [employees, setEmployees] = useState<ManagedEmployee[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState<ManagedEmployee | null>(null);

  const [category, setCategory] = useState<DeductionCategoryType>("shoes");
  const [itemName, setItemName] = useState("Safety Shoes");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [submitting, setSubmitting] = useState(false);

  const [filterCat, setFilterCat] = useState<DeductionCategoryType | "all">("all");
  const [onlySelectedEmp, setOnlySelectedEmp] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [empRes, logRes] = await Promise.all([
        getSupervisorDeductionEmployees(),
        getDeductionEntries({ limit: 120 }),
      ]);
      if (empRes.success) setEmployees(empRes.data || []);
      if (logRes.success) setEntries(logRes.data || []);
    } catch {
      toast.error("Failed to load deductions data");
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

  const handleCategoryChange = (cat: DeductionCategoryType) => {
    setCategory(cat);
    const meta = CATEGORIES.find((c) => c.id === cat);
    setItemName(meta?.defaultItem || "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) {
      toast.error("Please select an employee first");
      return;
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast.error("Please enter a valid positive amount");
      return;
    }

    const trimmedName = itemName.trim();
    if (!trimmedName) {
      toast.error("Please enter a label / description");
      return;
    }

    setSubmitting(true);
    const res = await addDeductionEntry({
      employeeId: selectedEmployee.id,
      category,
      itemName: trimmedName,
      amount: numericAmount,
      notes: notes.trim() || undefined,
      date: date ? new Date(`${date}T12:00:00`).toISOString() : undefined,
    });
    setSubmitting(false);

    if (res.success && res.data) {
      toast.success(res.message);
      setEntries((prev) => [res.data, ...prev]);
      setAmount("");
      setNotes("");
      if (category === "other") setItemName("");
    } else {
      toast.error(res.message || "Failed to save entry");
    }
  };

  const handleDelete = async (id: string) => {
    const res = await deleteDeductionEntry(id);
    if (res.success) {
      toast.success(res.message);
      setEntries((prev) => prev.filter((x) => x.id !== id));
    } else {
      toast.error(res.message);
    }
  };

  const selectedTotals = useMemo(() => {
    if (!selectedEmployee) return { shoes: 0, canteen: 0, advance: 0, other: 0 };
    const empEntries = entries.filter((e) => e.employeeId === selectedEmployee.id);
    return {
      shoes: empEntries
        .filter((e) => e.category === "shoes")
        .reduce((s, e) => s + Number(e.amount || 0), 0),
      canteen: empEntries
        .filter((e) => e.category === "canteen")
        .reduce((s, e) => s + Number(e.amount || 0), 0),
      advance: empEntries
        .filter((e) => e.category === "advance")
        .reduce((s, e) => s + Number(e.amount || 0), 0),
      other: empEntries
        .filter((e) => e.category === "other")
        .reduce((s, e) => s + Number(e.amount || 0), 0),
    };
  }, [entries, selectedEmployee]);

  const visibleEntries = useMemo(() => {
    return entries.filter((e) => {
      if (filterCat !== "all" && e.category !== filterCat) return false;
      if (onlySelectedEmp && selectedEmployee && e.employeeId !== selectedEmployee.id)
        return false;
      return true;
    });
  }, [entries, filterCat, onlySelectedEmp, selectedEmployee]);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
          <IndianRupee className="h-6 w-6 text-indigo-600" />
          Manage Deductions &amp; Advance Payments
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Add Shoes, Canteen, Custom Deductions, or Advance Payments for employees in your assigned departments. Entries sync directly to monthly payroll.
        </p>
      </div>

      {/* Step 1: Select Employee */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold">1. Select Employee</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <EmployeeCodeSelector
            employees={employees}
            loading={loading}
            onSelect={setSelectedEmployee}
          />
          {selectedEmployee && (
            <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="h-5 w-5 text-indigo-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{selectedEmployee.name}</div>
                    <div className="text-xs text-slate-600 font-mono">
                      {selectedEmployee.empCode} • {selectedEmployee.department?.name || "N/A"}
                    </div>
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setSelectedEmployee(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-indigo-200/70 text-xs">
                <div className="bg-white rounded-lg px-2.5 py-1.5 border">
                  <span className="text-slate-500">Shoes:</span>{" "}
                  <span className="font-bold text-blue-700">₹{selectedTotals.shoes}</span>
                </div>
                <div className="bg-white rounded-lg px-2.5 py-1.5 border">
                  <span className="text-slate-500">Canteen:</span>{" "}
                  <span className="font-bold text-orange-700">₹{selectedTotals.canteen}</span>
                </div>
                <div className="bg-white rounded-lg px-2.5 py-1.5 border">
                  <span className="text-slate-500">Advance:</span>{" "}
                  <span className="font-bold text-purple-700">₹{selectedTotals.advance}</span>
                </div>
                <div className="bg-white rounded-lg px-2.5 py-1.5 border">
                  <span className="text-slate-500">Other:</span>{" "}
                  <span className="font-bold text-slate-800">₹{selectedTotals.other}</span>
                </div>
              </div>
            </div>
          )}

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
            <div className="max-h-52 overflow-y-auto border rounded-lg divide-y bg-white">
              {filteredEmployees.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">
                  No employees found in your assigned departments.
                </p>
              ) : (
                filteredEmployees.map((emp) => {
                  const isSel = selectedEmployee?.id === emp.id;
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => setSelectedEmployee(emp)}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between hover:bg-indigo-50/70 transition-colors ${
                        isSel ? "bg-indigo-50 font-semibold" : ""
                      }`}
                    >
                      <div>
                        <div className="text-sm text-slate-800">{emp.name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {emp.empCode} • {emp.department?.name || "N/A"}
                        </div>
                      </div>
                      {isSel && (
                        <Badge className="bg-indigo-600 text-white text-[10px]">Selected</Badge>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 2: Add Deduction / Advance */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold">2. Add Deduction or Advance Payment</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                      active
                        ? `${cat.color} ring-1 ring-current shadow-sm`
                        : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-xs font-bold">{cat.label}</span>
                    <span className="text-[11px] opacity-75 leading-tight">{cat.description}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <Label>
                  {category === "other" ? "Custom Deduction Name *" : "Description / Item *"}
                </Label>
                <Input
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder={
                    category === "other"
                      ? "e.g. Uniform, Helmet, ID Card..."
                      : "Item description"
                  }
                  className="mt-1"
                  required
                />
              </div>
              <div>
                <Label>Amount (₹) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="mt-1"
                  required
                />
              </div>
              <div>
                <Label>Date</Label>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label>Notes (Optional)</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any remarks or receipt details..."
                className="mt-1"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting || !selectedEmployee}
              className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6"
            >
              <IndianRupee className="h-4 w-4 mr-1.5" />
              {submitting
                ? "Saving..."
                : category === "advance"
                ? "Record Advance Payment"
                : "Add Deduction"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Step 3: History Table */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <CardTitle className="text-base font-bold">
            Recent Deductions &amp; Advances ({visibleEntries.length})
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "shoes", "canteen", "advance", "other"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize transition-colors ${
                  filterCat === cat
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat}
              </button>
            ))}
            {selectedEmployee && (
              <Button
                size="sm"
                variant={onlySelectedEmp ? "default" : "outline"}
                onClick={() => setOnlySelectedEmp((v) => !v)}
                className="text-xs h-7"
              >
                {onlySelectedEmp ? selectedEmployee.name : "Only Selected"}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={loadData} className="h-7">
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {visibleEntries.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">No entries found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Employee</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Item / Notes</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {visibleEntries.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-xs text-slate-500">
                        {new Date(item.date).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-800">{item.employee?.name}</div>
                        <div className="text-xs font-mono text-slate-400">
                          {item.employee?.empCode} • {item.employee?.department?.name}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            CATEGORY_BADGE[item.category] || "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {item.category}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-700">{item.itemName}</div>
                        {item.notes && <div className="text-xs text-slate-400">{item.notes}</div>}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-bold text-slate-900">
                        ₹{item.amount}
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-500 hover:text-red-700 h-7 px-2"
                          onClick={() => handleDelete(item.id)}
                          title="Delete & reverse payroll deduction"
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
