"use client";

import { useId, useState } from "react";
import dynamic from "next/dynamic";
import { ScanBarcode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const BarcodeScanner = dynamic(() => import("@/components/BarCode"), { ssr: false });

type Props<T> = {
  employees: T[];
  loading: boolean;
  onSelect: (employee: T | null) => void;
};

export default function EmployeeCodeSelector<T extends { empCode: string; name: string }>({
  employees,
  loading,
  onSelect,
}: Props<T>) {
  const inputId = useId();
  const [code, setCode] = useState("");
  const [scannerVisible, setScannerVisible] = useState(false);
  const [error, setError] = useState("");

  const selectByCode = (value: string) => {
    const cleaned = value.trim().toUpperCase();
    if (loading) return;
    const employee = employees.find((item) => item.empCode.trim().toUpperCase() === cleaned);
    onSelect(employee || null);
    if (!employee) {
      setCode(cleaned);
      setError(cleaned ? `No accessible employee found for code: ${cleaned}` : "Enter an employee code.");
      return;
    }
    setError("");
    setCode("");
    setScannerVisible(false);
  };

  return (
    <div className="space-y-3 rounded-lg border bg-slate-50 p-3">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          selectByCode(code);
        }}
        className="space-y-2"
      >
        <Label htmlFor={inputId}>Employee code</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id={inputId}
            value={code}
            onChange={(event) => {
              setCode(event.target.value.toUpperCase());
              setError("");
              onSelect(null);
            }}
            placeholder="Enter or scan employee code"
            autoComplete="off"
            spellCheck={false}
            disabled={loading}
            aria-invalid={!!error}
            aria-describedby={error ? `${inputId}-error` : undefined}
            className="min-w-0 flex-1 bg-white"
          />
          <Button type="submit" disabled={loading || !code.trim()}>Find Employee</Button>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            aria-expanded={scannerVisible}
            onClick={() => setScannerVisible((visible) => !visible)}
          >
            <ScanBarcode className="mr-2 h-4 w-4" />
            {scannerVisible ? "Hide Scanner" : "Scan Barcode"}
          </Button>
        </div>
      </form>
      {error && <p id={`${inputId}-error`} role="alert" className="text-sm text-red-600">{error}</p>}
      {scannerVisible && (
        <BarcodeScanner onScan={selectByCode} openTriggerCount={1} />
      )}
      <p className="text-xs text-slate-500">Scan an employee barcode, enter their code, or select by name below.</p>
    </div>
  );
}
