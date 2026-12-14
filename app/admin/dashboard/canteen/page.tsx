"use client";

import { useEffect, useState } from "react";
import {
  getCanteenUsers,
  upsertCanteenUser,
  deleteCanteenUser,
} from "@/actions/canteenUsers";
import { getDeductionEntries, deleteDeductionEntry } from "@/actions/deductions";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  UtensilsCrossed,
  UserPlus,
  Pencil,
  Trash2,
  Save,
  X,
  IndianRupee,
  RefreshCw,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function ManageCanteenPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [editPassword, setEditPassword] = useState("");

  const [deleteId, setDeleteId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, lRes] = await Promise.all([
        getCanteenUsers(),
        getDeductionEntries({ category: "canteen", limit: 50 }),
      ]);
      if (uRes.success) setUsers(uRes.data || []);
      if (lRes.success) setLogs(lRes.data || []);
    } catch {
      toast.error("Failed to load canteen data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async () => {
    if (!newUsername.trim() || !newPassword.trim()) {
      toast.error("Username and password are required");
      return;
    }
    setSaving(true);
    const res = await upsertCanteenUser({
      username: newUsername,
      password: newPassword,
    });
    setSaving(false);
    if (res.success) {
      toast.success(res.message);
      setNewUsername("");
      setNewPassword("");
      setIsAddOpen(false);
      loadData();
    } else {
      toast.error(res.message);
    }
  };

  const handleUpdate = async (id: string) => {
    setSaving(true);
    const res = await upsertCanteenUser({
      id,
      username: editUsername,
      password: editPassword || undefined,
    });
    setSaving(false);
    if (res.success) {
      toast.success(res.message);
      setEditingId(null);
      setEditPassword("");
      loadData();
    } else {
      toast.error(res.message);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteId) return;
    const res = await deleteCanteenUser(deleteId);
    if (res.success) {
      toast.success(res.message);
      setDeleteId(null);
      loadData();
    } else {
      toast.error(res.message);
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

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <UtensilsCrossed className="h-6 w-6 text-orange-600" />
            Manage Canteen Users
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Create login accounts for canteen staff to log Food, Snacks &amp; custom canteen deductions.
          </p>
        </div>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="bg-orange-600 hover:bg-orange-700 text-white">
              <UserPlus className="h-4 w-4 mr-2" />
              Add Canteen User
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Canteen User</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <label className="text-xs font-bold uppercase text-slate-500">
                  Username (letters &amp; numbers only)
                </label>
                <Input
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""))}
                  placeholder="e.g. canteen1"
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-bold uppercase text-slate-500">
                  Password
                </label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter password"
                  className="mt-1"
                />
              </div>
              <Button
                onClick={handleCreate}
                disabled={saving}
                className="w-full bg-orange-600 hover:bg-orange-700 text-white"
              >
                {saving ? "Creating..." : "Create Canteen Account"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Canteen Accounts Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Canteen Accounts ({users.length})</CardTitle>
          <Button variant="ghost" size="sm" onClick={loadData}>
            <RefreshCw className="h-4 w-4 mr-1" /> Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-400 py-6 text-center">Loading...</p>
          ) : users.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-sm">
              No canteen accounts created yet. Click <strong>Add Canteen User</strong> to create one.
            </div>
          ) : (
            <div className="divide-y">
              {users.map((u) => {
                const isEditing = editingId === u.id;
                return (
                  <div
                    key={u.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    {isEditing ? (
                      <div className="flex flex-col sm:flex-row gap-2 flex-1">
                        <Input
                          value={editUsername}
                          onChange={(e) =>
                            setEditUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""))
                          }
                          placeholder="Username"
                          className="max-w-xs"
                        />
                        <Input
                          type="password"
                          value={editPassword}
                          onChange={(e) => setEditPassword(e.target.value)}
                          placeholder="New password (optional)"
                          className="max-w-xs"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleUpdate(u.id)} disabled={saving}>
                            <Save className="h-4 w-4 mr-1" /> Save
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800">{u.username}</span>
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
                              Canteen
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">
                            Created {new Date(u.createdAt).toLocaleDateString("en-IN")}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingId(u.id);
                              setEditUsername(u.username);
                              setEditPassword("");
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setDeleteId(u.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Canteen Deductions Log */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-orange-600" />
            Recent Canteen Deductions ({logs.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              No canteen entries logged yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">Date &amp; Time</th>
                    <th className="py-2 pr-3">Employee</th>
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3">Notes</th>
                    <th className="py-2 pr-3">Added By</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {logs.map((log) => (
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
                      <td className="py-2.5 pr-3 text-xs text-slate-500">
                        {log.addedBy?.username || "System"}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-bold text-orange-700">
                        ₹{log.amount}
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-500 hover:text-red-700 h-7 px-2"
                          onClick={() => handleDeleteLog(log.id)}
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

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Canteen User?</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
