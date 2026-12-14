"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UtensilsCrossed, LogOut } from "lucide-react";

export default function CanteenLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Logged out successfully");
      router.push("/login");
    } catch (err) {
      console.error("Logout error:", err);
      toast.error("Failed to logout");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="w-full bg-white shadow-sm border-b px-4 sm:px-6 py-3 flex justify-between items-center sticky top-0 z-20">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-orange-100 text-orange-600">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base sm:text-lg font-extrabold text-slate-900 leading-tight">
              Attendx<span className="text-orange-600">Canteen</span>
            </div>
            <div className="text-[11px] text-slate-500">Food, Snacks &amp; Canteen Deductions</div>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 py-2 px-3 bg-red-500 text-white text-sm font-medium rounded-md hover:bg-red-600 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </header>

      <main className="flex-1 p-3 sm:p-6 max-w-5xl w-full mx-auto">{children}</main>
    </div>
  );
}
