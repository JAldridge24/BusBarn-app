import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PHASE_ORDER, PHASE_COLORS } from "@/lib/phaseConfig";
import { Button } from "@/components/ui/button";
import { Plus, Upload } from "lucide-react";
import TemplateCard from "@/components/templates/TemplateCard";
import TemplateEditDialog from "@/components/templates/TemplateEditDialog";
import TemplateViewDialog from "@/components/templates/TemplateViewDialog";
import ImportChecklistDialog from "@/components/templates/ImportChecklistDialog";
import { useAuth } from "@/lib/AuthContext";

export default function Templates() {
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [showImport, setShowImport] = useState(false);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ["templates"],
    queryFn: () => base44.entities.TaskTemplate.list("-created_date"),
  });

  const createTemplate = useMutation({
    mutationFn: (data) => base44.entities.TaskTemplate.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["templates"] }),
  });

  const updateTemplate = useMutation({
    mutationFn: (data) => base44.entities.TaskTemplate.update(data.id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["templates"] }),
  });

  const deleteTemplate = useMutation({
    mutationFn: (id) => base44.entities.TaskTemplate.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["templates"] }),
  });

  const handleSave = (data) => {
    if (data.id) updateTemplate.mutate(data);
    else createTemplate.mutate(data);
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Checklists</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Reusable checklists for common jobs
          </p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowImport(true)} className="gap-2">
              <Upload className="w-4 h-4" />
              Import from Spreadsheet
            </Button>
            <Button onClick={() => setEditing({})} className="gap-2">
              <Plus className="w-4 h-4" />
              New Checklist
            </Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <div key={i} className="h-44 rounded-xl bg-muted animate-pulse" />)}
        </div>
      ) : templates.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-lg font-medium">No checklists yet</p>
          <p className="text-sm mt-1">Create reusable checklists to speed up new builds</p>
          {isAdmin && (
            <Button className="mt-4" onClick={() => setEditing({})}>
              Create First Checklist
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {PHASE_ORDER.map(phase => {
            const phaseTemplates = templates.filter(t => t.phase === phase);
            if (phaseTemplates.length === 0) return null;
            const label = PHASE_COLORS[phase]?.label || phase;
            return (
              <div key={phase}>
                <h3 className="text-lg font-semibold capitalize mb-3">{label}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {phaseTemplates.map(t => (
                    <div
                      key={t.id}
                      onClick={() => !isAdmin && setViewing(t)}
                      className={!isAdmin ? "cursor-pointer" : ""}
                    >
                      <TemplateCard
                        template={t}
                        onEdit={() => setEditing(t)}
                        onDelete={() => deleteTemplate.mutate(t.id)}
                        isReadOnly={!isAdmin}
                      />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isAdmin && editing !== null && (
        <TemplateEditDialog
          template={editing}
          open
          onClose={() => setEditing(null)}
          onSave={handleSave}
        />
      )}

      {isAdmin && (
        <ImportChecklistDialog
          open={showImport}
          onClose={() => setShowImport(false)}
          onSave={(data) => { createTemplate.mutate(data); setShowImport(false); }}
        />
      )}

      <TemplateViewDialog
        template={viewing}
        open={!!viewing}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}