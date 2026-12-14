"use server";

import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

const USERNAME_REGEX = /^[a-z0-9]+$/;

export async function getCanteenUsers() {
  try {
    const users = await prisma.user.findMany({
      where: { role: "canteen" },
      orderBy: { createdAt: "desc" },
    });
    return { success: true, data: users };
  } catch (err) {
    console.error("Fetch canteen users error:", err);
    return { success: false, message: "Failed to fetch canteen users" };
  }
}

export async function upsertCanteenUser(data: {
  id?: string;
  username: string;
  password?: string;
}) {
  try {
    const username = data.username ? data.username.toLowerCase().trim() : "";

    if (!USERNAME_REGEX.test(username)) {
      return {
        success: false,
        message: "Username must be a single word — only letters and numbers, no spaces or special characters.",
      };
    }

    if (data.id) {
      const updateData: any = { username };
      if (data.password) {
        updateData.password = await bcrypt.hash(data.password, 10);
      }

      await prisma.user.update({
        where: { id: data.id },
        data: updateData,
      });
      revalidatePath("/admin/dashboard/canteen");
      return { success: true, message: "Canteen user updated successfully" };
    } else {
      if (!data.password) {
        return { success: false, message: "Password is required for new canteen user" };
      }

      const hashedPassword = await bcrypt.hash(data.password, 10);
      await prisma.user.create({
        data: {
          username,
          password: hashedPassword,
          role: "canteen",
          accessedDepartments: [],
          isSuperAdmin: false,
        },
      });
      revalidatePath("/admin/dashboard/canteen");
      return { success: true, message: "Canteen user created successfully" };
    }
  } catch (err: any) {
    console.error("Upsert canteen user error:", err);
    if (err.code === "P2002") {
      return { success: false, message: "Username already exists" };
    }
    return { success: false, message: "Failed to save canteen user" };
  }
}

export async function deleteCanteenUser(id: string) {
  try {
    await prisma.user.delete({ where: { id } });
    revalidatePath("/admin/dashboard/canteen");
    return { success: true, message: "Canteen user deleted successfully" };
  } catch (err) {
    console.error("Delete canteen user error:", err);
    return { success: false, message: "Failed to delete canteen user" };
  }
}
