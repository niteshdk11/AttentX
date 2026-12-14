"use server";

import prisma from "@/lib/prisma";
import { getUserFromCookies } from "@/lib/auth";
import { calculateSalaryComponents } from "@/lib/payroll-core";

export type DeductionCategoryType = "canteen" | "shoes" | "advance" | "other";

/**
 * Sync a deduction/advance delta (+/-) into an existing MonthlyAttendanceSummary
 * covering `entryDate`, if one already exists.
 */
async function syncSummaryForEmployeeDate(
  employeeId: string,
  entryDate: Date,
  category: DeductionCategoryType,
  itemName: string,
  deltaAmount: number
) {
  const summary = await prisma.monthlyAttendanceSummary.findFirst({
    where: {
      employeeId,
      cycleStart: { lte: entryDate },
      cycleEnd: { gte: entryDate },
    },
    include: {
      employee: true,
    },
  });

  if (!summary) return;

  const currentDeductions: Record<string, number> = {
    shoes: 0,
    canteen: 0,
    ...((summary.deductions as Record<string, number>) || {}),
  };

  let nextAdvance = summary.advanceAmount || 0;

  if (category === "advance") {
    nextAdvance = Math.max(0, Math.round((nextAdvance + deltaAmount) * 100) / 100);
  } else if (category === "canteen") {
    currentDeductions.canteen = Math.max(
      0,
      Math.round((Number(currentDeductions.canteen || 0) + deltaAmount) * 100) / 100
    );
  } else if (category === "shoes") {
    currentDeductions.shoes = Math.max(
      0,
      Math.round((Number(currentDeductions.shoes || 0) + deltaAmount) * 100) / 100
    );
  } else {
    const key = itemName.trim() || "other";
    const nextVal = Math.max(
      0,
      Math.round((Number(currentDeductions[key] || 0) + deltaAmount) * 100) / 100
    );
    if (nextVal === 0 && deltaAmount < 0) {
      delete currentDeductions[key];
    } else {
      currentDeductions[key] = nextVal;
    }
  }

  const emp = summary.employee;
  const { netSalary } = calculateSalaryComponents({
    totalHours: summary.totalHours,
    hourlyRate: summary.hourlyRate,
    overtimeHours: summary.overtimeHours,
    advanceAmount: nextAdvance,
    deductions: currentDeductions,
    daysPresent: summary.daysPresent,
    pfActive: emp.pfActive,
    pfAmountPerDay: emp.pfAmountPerDay,
    esicActive: emp.esicActive,
    esicAmountPerDay: emp.esicAmountPerDay,
    ptActive: emp.ptActive,
    ptAmountPerDay: emp.ptAmountPerDay,
    wbcActive: emp.wbcActive,
    wbcAmountPerDay: emp.wbcAmountPerDay,
    mlwfActive: emp.mlwfActive,
    mlwfAmountPerDay: emp.mlwfAmountPerDay,
  });

  await prisma.monthlyAttendanceSummary.update({
    where: { id: summary.id },
    data: {
      advanceAmount: nextAdvance,
      deductions: currentDeductions,
      netSalary,
    },
  });
}

/* =========================================================
   ADD DEDUCTION / ADVANCE ENTRY
========================================================= */
export async function addDeductionEntry(input: {
  employeeId: string;
  category: DeductionCategoryType;
  itemName: string;
  amount: number;
  notes?: string;
  date?: string;
}) {
  try {
    const jwtUser = await getUserFromCookies();
    if (!jwtUser) {
      return { success: false, message: "Unauthorized. Please log in again." };
    }

    const user = await prisma.user.findUnique({ where: { id: jwtUser.id } });
    if (!user) {
      return { success: false, message: "User account not found." };
    }

    const amount = Number(input.amount);
    if (isNaN(amount) || amount <= 0) {
      return { success: false, message: "Amount must be a positive number." };
    }

    const itemName = (input.itemName || "").trim();
    if (!itemName) {
      return { success: false, message: "Item name / description is required." };
    }

    const employee = await prisma.employee.findUnique({
      where: { id: input.employeeId },
      include: { department: { select: { name: true } } },
    });
    if (!employee) {
      return { success: false, message: "Employee not found." };
    }

    // Role-based access checks
    if (user.role === "canteen") {
      if (input.category !== "canteen") {
        return {
          success: false,
          message: "Canteen users can only add canteen deductions.",
        };
      }
    } else if (user.role === "supervisor") {
      if (
        !user.isSuperAdmin &&
        !user.accessedDepartments.includes(employee.departmentId)
      ) {
        return {
          success: false,
          message: `Access Denied: You do not have authority over the "${employee.department?.name || "Unknown"}" department.`,
        };
      }
    } else if (user.role !== "admin") {
      return { success: false, message: "Unauthorized role." };
    }

    const entryDate = input.date ? new Date(input.date) : new Date();
    if (isNaN(entryDate.getTime())) {
      return { success: false, message: "Invalid date." };
    }

    const created = await prisma.deductionEntry.create({
      data: {
        employeeId: employee.id,
        category: input.category,
        itemName,
        amount: Math.round(amount * 100) / 100,
        notes: input.notes?.trim() || null,
        date: entryDate,
        addedById: user.id,
      },
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            empCode: true,
            department: { select: { name: true } },
          },
        },
        addedBy: {
          select: { username: true, role: true },
        },
      },
    });

    // Live sync into existing MonthlyAttendanceSummary if present
    await syncSummaryForEmployeeDate(
      employee.id,
      entryDate,
      input.category,
      itemName,
      created.amount
    );

    return {
      success: true,
      message: `Added ₹${created.amount} (${itemName}) for ${employee.name}`,
      data: {
        ...created,
        date: created.date.toISOString(),
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
    };
  } catch (error: any) {
    console.error("Add deduction entry error:", error);
    return {
      success: false,
      message: error.message || "Failed to add entry",
    };
  }
}

/* =========================================================
   DELETE DEDUCTION / ADVANCE ENTRY
========================================================= */
export async function deleteDeductionEntry(entryId: string) {
  try {
    const jwtUser = await getUserFromCookies();
    if (!jwtUser) {
      return { success: false, message: "Unauthorized" };
    }

    const user = await prisma.user.findUnique({ where: { id: jwtUser.id } });
    if (!user) {
      return { success: false, message: "User not found" };
    }

    const entry = await prisma.deductionEntry.findUnique({
      where: { id: entryId },
      include: { employee: { select: { departmentId: true } } },
    });
    if (!entry) {
      return { success: false, message: "Entry not found" };
    }

    if (user.role === "canteen" && entry.category !== "canteen") {
      return { success: false, message: "Canteen users can only delete canteen entries." };
    }

    if (
      user.role === "supervisor" &&
      !user.isSuperAdmin &&
      !user.accessedDepartments.includes(entry.employee.departmentId)
    ) {
      return { success: false, message: "Access Denied for this department." };
    }

    await prisma.deductionEntry.delete({ where: { id: entryId } });

    await syncSummaryForEmployeeDate(
      entry.employeeId,
      entry.date,
      entry.category as DeductionCategoryType,
      entry.itemName,
      -entry.amount
    );

    return { success: true, message: "Entry removed and payroll synced." };
  } catch (error: any) {
    console.error("Delete deduction entry error:", error);
    return { success: false, message: error.message || "Failed to delete entry" };
  }
}

/* =========================================================
   GET DEDUCTION ENTRIES (ROLE-SCOPED)
========================================================= */
export async function getDeductionEntries(filters?: {
  employeeId?: string;
  category?: DeductionCategoryType | "all";
  limit?: number;
}) {
  try {
    const jwtUser = await getUserFromCookies();
    if (!jwtUser) {
      return { success: false, message: "Unauthorized", data: [] };
    }

    const user = await prisma.user.findUnique({ where: { id: jwtUser.id } });
    if (!user) {
      return { success: false, message: "User not found", data: [] };
    }

    const where: any = {};

    if (filters?.employeeId) {
      where.employeeId = filters.employeeId;
    }

    if (user.role === "canteen") {
      where.category = "canteen";
    } else if (filters?.category && filters.category !== "all") {
      where.category = filters.category;
    }

    if (user.role === "supervisor" && !user.isSuperAdmin) {
      where.employee = {
        departmentId: { in: user.accessedDepartments },
      };
    }

    const entries = await prisma.deductionEntry.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            empCode: true,
            department: { select: { id: true, name: true } },
          },
        },
        addedBy: {
          select: { username: true, role: true },
        },
      },
      orderBy: { date: "desc" },
      take: filters?.limit ?? 100,
    });

    return {
      success: true,
      data: entries.map((e) => ({
        ...e,
        date: e.date.toISOString(),
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
      })),
    };
  } catch (error: any) {
    console.error("Get deduction entries error:", error);
    return { success: false, message: error.message, data: [] };
  }
}

/* =========================================================
   GET EMPLOYEES FOR CANTEEN PORTAL (WITH FACE DATA)
========================================================= */
export async function getCanteenEmployees() {
  try {
    const jwtUser = await getUserFromCookies();
    if (!jwtUser || (jwtUser.role !== "canteen" && jwtUser.role !== "admin")) {
      return { success: false, message: "Unauthorized", data: [] };
    }

    const employees = await prisma.employee.findMany({
      select: {
        id: true,
        empCode: true,
        name: true,
        mobile: true,
        departmentId: true,
        department: { select: { id: true, name: true } },
        faceData: {
          select: {
            id: true,
            descriptors: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });

    return { success: true, data: employees };
  } catch (error: any) {
    console.error("Get canteen employees error:", error);
    return { success: false, message: error.message, data: [] };
  }
}

/* =========================================================
   GET EMPLOYEES FOR SUPERVISOR DEDUCTIONS (DEPT-SCOPED)
========================================================= */
export async function getSupervisorDeductionEmployees() {
  try {
    const jwtUser = await getUserFromCookies();
    if (!jwtUser || (jwtUser.role !== "supervisor" && jwtUser.role !== "admin")) {
      return { success: false, message: "Unauthorized", data: [] };
    }

    const user = await prisma.user.findUnique({ where: { id: jwtUser.id } });
    if (!user) return { success: false, message: "User not found", data: [] };

    const where =
      user.role === "supervisor" && !user.isSuperAdmin
        ? { departmentId: { in: user.accessedDepartments } }
        : {};

    const employees = await prisma.employee.findMany({
      where,
      select: {
        id: true,
        empCode: true,
        name: true,
        mobile: true,
        departmentId: true,
        department: { select: { id: true, name: true } },
      },
      orderBy: { name: "asc" },
    });

    return { success: true, data: employees };
  } catch (error: any) {
    console.error("Get supervisor deduction employees error:", error);
    return { success: false, message: error.message, data: [] };
  }
}
