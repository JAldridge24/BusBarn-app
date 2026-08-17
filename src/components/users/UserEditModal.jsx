import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function UserEditModal({ user, open, onOpenChange, onSave, isLoading }) {
  const [fullName, setFullName] = useState(user?.display_name || user?.full_name || "");

  useEffect(() => {
    setFullName(user?.display_name || user?.full_name || "");
  }, [user?.id]);

  const handleSave = () => {
    if (fullName.trim()) {
      onSave(fullName.trim());
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Edit User Profile</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Full Name *</Label>
            <Input 
              value={fullName} 
              onChange={(e) => setFullName(e.target.value)} 
              placeholder="Full name"
              disabled={isLoading}
            />
          </div>
          <div className="text-xs text-muted-foreground">
            <p>Email: {user?.email}</p>
            <p className="capitalize">Role: {user?.role}</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!fullName.trim() || isLoading}>
            {isLoading ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}