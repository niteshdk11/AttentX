"use client";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { Clock, LogOut, ScanBarcode, IndianRupee } from "lucide-react";
import { useEffect, useState } from "react";
import { getCurrentUserDepartment } from "@/actions/department";
import { IDepartment } from "@/lib/models/Department";

interface SupervisorLayoutProps {
    children: React.ReactNode;
}

export default function SupervisorLayout({ children }: SupervisorLayoutProps) {
    const router = useRouter();
    const pathname = usePathname();
    const [departments, setDepartments] = useState<IDepartment[]>([]);
    const [isSuperAdmin, setIsSuperAdmin] = useState(false);
    const [loading, setLoading] = useState(true);

    const handleLogout = async () => {
        try {
            await fetch("/api/auth/logout", { method: "POST" });
            toast.success("✅ Logged out successfully");
            router.push("/login");
        } catch (err) {
            console.error("Logout error:", err);
            toast.error(" Failed to logout");
        }
    };

    useEffect(() => {
        const fetchDepartment = async () => {
            try {
                const res = await getCurrentUserDepartment();
                if (res.success && res.data) {
                    setDepartments(res.data);
                }
                if (res.isSuperAdmin) {
                    setIsSuperAdmin(true);
                }
            } catch (err) {
                console.error("Failed to fetch department:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchDepartment();
    }, []);

    return (
        <div className="flex min-h-screen flex-col bg-gray-100">
            {/* Top Navbar */}
            <header className="w-full bg-white shadow-md border-b px-4 sm:px-6 py-3 flex justify-between items-center">
                {/* Left: Department Name */}
                <div className="text-sm sm:text-lg font-semibold text-indigo-600 truncate max-w-[60%]">
                    {loading ? (
                        "Loading..."
                    ) : isSuperAdmin ? (
                        <span className="flex items-center gap-1"><span className="text-purple-600 font-bold">ALL DEPARTMENTS</span> (Super Admin)</span>
                    ) : departments.length > 0 ? (
                        `Depts: ${departments.map(d => d.name).join(", ")}`
                    ) : (
                        "No Departments Assigned"
                    )}
                </div>

                {/* Right: Scanner, Deductions, History & Logout */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                    {/* Scanner Button */}
                    <button
                        onClick={() => router.push("/dashboard")}
                        className={`flex items-center gap-1 py-2 px-2.5 sm:px-3 rounded-md text-sm font-medium transition-colors ${
                            pathname === "/dashboard"
                                ? "bg-indigo-600 text-white"
                                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                    >
                        <ScanBarcode className="h-4 w-4" />
                        <span className="hidden sm:inline">Scanner</span>
                    </button>

                    {/* Deductions & Advances Button */}
                    <button
                        onClick={() => router.push("/dashboard/deductions")}
                        className={`flex items-center gap-1 py-2 px-2.5 sm:px-3 rounded-md text-sm font-medium transition-colors ${
                            pathname?.startsWith("/dashboard/deductions")
                                ? "bg-indigo-600 text-white"
                                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                    >
                        <IndianRupee className="h-4 w-4" />
                        <span className="hidden sm:inline">Deductions</span>
                    </button>

                    {/* History Button */}
                    <button
                        onClick={() => router.push("/dashboard/history")}
                        className={`flex items-center gap-1 py-2 px-2.5 sm:px-3 rounded-md text-sm font-medium transition-colors ${
                            pathname?.startsWith("/dashboard/history")
                                ? "bg-indigo-600 text-white"
                                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                    >
                        <Clock className="h-4 w-4" />
                        <span className="hidden sm:inline">History</span>
                    </button>

                    {/* Logout Button */}
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-1 py-2 px-2.5 sm:px-3 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors"
                    >
                        <LogOut className="h-4 w-4" />
                        <span className="hidden sm:inline">Logout</span>
                    </button>
                </div>
            </header>

            {/* Main content */}
            <main className="flex-1 p-2 sm:p-6 overflow-auto">{children}</main>
        </div>
    );
}
