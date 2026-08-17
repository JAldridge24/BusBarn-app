import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { MoreVertical, Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";

export default function BuildActionsMenu({ build, tasks = [], currentUser, redirectOnDelete = false }) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const isAdmin = currentUser?.role === "admin";
  const isArchived = build.archived;

  const handleArchive = async () => {
    setLoading(true);
    await base44.entities.BusBuild.update(build.id, { archived: !isArchived });
    queryClient.invalidateQueries({ queryKey: ["builds"] });
    queryClient.invalidateQueries({ queryKey: ["build", build.id] });
    toast.success(isArchived ? "Build restored from archive" : "Build archived");
    setLoading(false);
  };

  const handleDelete = async () => {
    setLoading(true);
    // Delete all associated tasks first
    const buildTasks = tasks.filter(t => t.bus_build_id === build.id);
    await Promise.all(buildTasks.map(t => base44.entities.Task.delete(t.id)));
    await base44.entities.BusBuild.delete(build.id);
    queryClient.invalidateQueries({ queryKey: ["builds"] });
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    toast.success("Build and all associated tasks permanently deleted");
    setLoading(false);
    if (redirectOnDelete) navigate("/builds");
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" disabled={loading}>
            <MoreVertical className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={handleArchive}>
            {isArchived ? (
              <><ArchiveRestore className="w-4 h-4 mr-2" /> Restore from Archive</>
            ) : (
              <><Archive className="w-4 h-4 mr-2" /> Archive Build</>
            )}
          </DropdownMenuItem>
          {isAdmin && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => setShowDeleteConfirm(true)}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Permanently
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{build.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the build and all {tasks.filter(t => t.bus_build_id === build.id).length} associated tasks. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
            >
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}