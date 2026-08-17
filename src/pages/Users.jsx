import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Mail, Trash2, Pencil, Send, Clock, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import UserEditModal from "@/components/users/UserEditModal";

// A user is considered "active" if they have logged in (full_name is set by auth on first login)
// or if an admin has manually set a display_name for them
function isActiveUser(u) {
  return (u.full_name && u.full_name.trim().length > 0) || (u.display_name && u.display_name.trim().length > 0);
}

function getDisplayName(u) {
  return u.display_name || u.full_name || u.email;
}

function getInitials(name) {
  if (!name) return "?";
  return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
}

export default function Users() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", role: "" });
  const [invitingId, setInvitingId] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const queryClient = useQueryClient();

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await base44.functions.invoke('getAllUsers', {});
      return res.data.users || [];
    },
  });

  const activeUsers = users.filter(isActiveUser);
  const pendingUsers = users.filter(u => !isActiveUser(u));

  // Invite a new user
  const createUser = useMutation({
    mutationFn: async (data) => {
      await base44.users.inviteUser(data.email, data.role);
      // Track the invite on the user record if it already exists, else it's created by the platform
      // We store invite metadata on any matching user record
      const existing = users.find(u => u.email === data.email);
      if (existing) {
        await base44.entities.User.update(existing.id, {
          invite_sent_at: new Date().toISOString(),
          invite_email: data.email,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setShowAdd(false);
      setForm({ name: "", email: "", role: "" });
      toast.success("Invite sent successfully!");
    },
    onError: (error) => {
      const message = error?.message || "";
      if (message.toLowerCase().includes("invalid") || message.toLowerCase().includes("email")) {
        toast.error("Invalid email address");
      } else if (message.toLowerCase().includes("limit") || message.toLowerCase().includes("quota")) {
        toast.error("Invite limit reached");
      } else if (message.toLowerCase().includes("duplicate") || message.toLowerCase().includes("already")) {
        toast.error("This email is already registered");
      } else {
        toast.error(message || "Failed to send invite");
      }
    },
  });

  // Update an existing user's display name
  const updateUser = useMutation({
    mutationFn: async ({ id, fullName }) => {
      await base44.entities.User.update(id, { display_name: fullName });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      setShowEditModal(false);
      setEditingUser(null);
      toast.success("Name updated!");
    },
    onError: (error) => {
      toast.error(`Error: ${error.message}`);
    },
  });

  // Delete a user — also unassign them from any tasks
  const deleteUser = useMutation({
    mutationFn: async (id) => {
      const userToDelete = users.find(u => u.id === id);
      const userName = userToDelete?.display_name || userToDelete?.full_name || "";
      if (userName) {
        const allTasks = await base44.entities.Task.filter({ assigned_to: userName });
        await Promise.all(allTasks.map(t => base44.entities.Task.update(t.id, { assigned_to: "" })));
      }
      await base44.entities.User.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  // Resend an invite
  const resendInvite = useMutation({
    mutationFn: async ({ email, role, id }) => {
      await base44.users.inviteUser(email, role);
      if (id) {
        await base44.entities.User.update(id, { invite_sent_at: new Date().toISOString() });
      }
    },
    onSuccess: () => {
      setInvitingId(null);
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("Invite resent!");
    },
    onError: (error) => {
      setInvitingId(null);
      const message = error?.message || "";
      if (message.toLowerCase().includes("invalid") || message.toLowerCase().includes("email")) {
        toast.error("Invalid email address");
      } else if (message.toLowerCase().includes("limit") || message.toLowerCase().includes("quota")) {
        toast.error("Invite limit reached");
      } else {
        toast.error("Failed to resend invite");
      }
    },
  });

  const handleAddUser = () => {
    if (form.name && form.email && form.role) {
      createUser.mutate(form);
    }
  };

  const handleResendInvite = (appUser) => {
    setInvitingId(appUser.id);
    resendInvite.mutate({ email: appUser.email, role: appUser.role, id: appUser.id });
  };

  return (
    <>
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Users</h1>
            <p className="text-muted-foreground text-sm mt-1">Manage app access and permissions</p>
          </div>
          {isAdmin && (
            <Button onClick={() => setShowAdd(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              Add User
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />)}
          </div>
        ) : (
          <div className="rounded-xl border border-border overflow-hidden">
            {/* Table header */}
            <div className="grid grid-cols-[2fr_2fr_1fr_1fr_auto] gap-4 px-4 py-2.5 bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              <span>Name</span>
              <span>Email</span>
              <span>Role</span>
              <span>Status</span>
              {isAdmin && <span />}
            </div>

            {users.length === 0 && (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">No users yet.</div>
            )}

            {users.map(appUser => {
              const active = isActiveUser(appUser);
              return (
                <div
                  key={appUser.id}
                  className="grid grid-cols-[2fr_2fr_1fr_1fr_auto] gap-4 items-center px-4 py-3 border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors"
                >
                  {/* Name + avatar */}
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="w-8 h-8 shrink-0">
                      <AvatarFallback className={`text-xs font-semibold ${active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                        {getInitials(active ? (appUser.full_name || appUser.email) : appUser.email)}
                      </AvatarFallback>
                    </Avatar>
                    <span className={`text-sm font-medium truncate ${active ? "" : "text-muted-foreground"}`}>
                      {active ? getDisplayName(appUser) : "—"}
                    </span>
                  </div>

                  {/* Email */}
                  <span className="text-sm text-muted-foreground truncate">{appUser.email}</span>

                  {/* Role */}
                  <Badge variant="outline" className="text-xs capitalize w-fit">{appUser.role}</Badge>

                  {/* Status */}
                  {active ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-500">
                      <Clock className="w-3.5 h-3.5" />
                      Pending
                    </span>
                  )}

                  {/* Actions */}
                  {isAdmin ? (
                    <div className="flex items-center gap-1">
                      {active && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-7 h-7 text-muted-foreground hover:text-foreground"
                          onClick={() => { setEditingUser(appUser); setShowEditModal(true); }}
                          title="Edit user"
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                      )}
                      {!active && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-7 h-7 text-muted-foreground hover:text-accent"
                          onClick={() => handleResendInvite(appUser)}
                          disabled={invitingId === appUser.id}
                          title="Resend invite"
                        >
                          <Send className="w-4 h-4" />
                        </Button>
                      )}
                      {appUser.role !== "admin" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-7 h-7 text-muted-foreground hover:text-destructive"
                          onClick={() => deleteUser.mutate(appUser.id)}
                          title={active ? "Delete user" : "Remove invite"}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ) : <span />}
                </div>
              );
            })}
          </div>
        )}

        {/* Add User Dialog */}
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Add User</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Full Name *</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Jane Smith"
                />
              </div>
              <div>
                <Label>Email *</Label>
                <Input
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="user@example.com"
                  type="email"
                />
              </div>
              <div>
                <Label>Role *</Label>
                <Select value={form.role} onValueChange={(value) => setForm({ ...form, role: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="user">User</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAdd(false)} disabled={createUser.isPending}>Cancel</Button>
              <Button
                onClick={handleAddUser}
                disabled={!form.name || !form.email || !form.role || createUser.isPending}
              >
                {createUser.isPending ? "Sending Invite..." : "Send Invite"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit User Modal */}
        {editingUser && (
          <UserEditModal
            user={editingUser}
            open={showEditModal}
            onOpenChange={setShowEditModal}
            onSave={(fullName) => updateUser.mutate({ id: editingUser.id, fullName })}
            isLoading={updateUser.isPending}
          />
        )}
      </div>
    </>
  );
}