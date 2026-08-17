import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, RotateCcw, CheckCircle2, Upload, Pencil, Check, Loader2, X, Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { base44 } from "@/api/base44Client";
import { PHASE_COLORS } from "@/lib/phaseConfig";
import { useLanguage } from "@/lib/LanguageContext";

const statusColors = {
  todo: "bg-slate-100 text-slate-700",
  in_progress: "bg-blue-100 text-blue-700",
  review: "bg-amber-100 text-amber-700",
  done: "bg-emerald-100 text-emerald-700",
  redo_required: "bg-red-100 text-red-700",
};

export default function SubtaskDetailSheetReadOnly({
  task, parentTask, prerequisiteTask, open, onClose, onSave, crewMembers, currentUser
}) {
  const { t } = useTranslation();
  const { lang, translate, translateBatch } = useLanguage();

  const [checklist, setChecklist] = useState(task?.checklist || []);
  const [showRedoForm, setShowRedoForm] = useState(false);
  const [redoNote, setRedoNote] = useState("");
  const [submittingRedo, setSubmittingRedo] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [replacingIdx, setReplacingIdx] = useState(null);
  const [editingCommentIdx, setEditingCommentIdx] = useState(null);
  const [commentDraft, setCommentDraft] = useState("");
  const replaceFileRef = useRef();
  const replacingIdxRef = useRef(null);

  const normalizePhotos = (arr) =>
    (arr || []).map(p => typeof p === "string" ? { url: p, comment: "" } : { url: p?.url || "", comment: p?.comment || "" });

  const [photos, setPhotos] = useState(() => normalizePhotos(task?.photos));
  useEffect(() => { setPhotos(normalizePhotos(task?.photos)); }, [task?.id]);

  // Translated dynamic strings
  const [translatedTitle, setTranslatedTitle] = useState(task?.title || "");
  const [translatedParentTitle, setTranslatedParentTitle] = useState(parentTask?.title || "");
  const [translatedPrereqTitle, setTranslatedPrereqTitle] = useState(prerequisiteTask?.title || "");
  const [translatedChecklistTexts, setTranslatedChecklistTexts] = useState([]);

  // Sync checklist from live updates
  useEffect(() => {
    if (task?.checklist) setChecklist(task.checklist);
  }, [task?.checklist]);

  // Translate dynamic content whenever task or language changes
  useEffect(() => {
    if (!task) return;
    let cancelled = false;
    async function run() {
      const [ttl, tptl, tpretl] = await Promise.all([
        translate(task.title || ""),
        translate(parentTask?.title || ""),
        translate(prerequisiteTask?.title || ""),
      ]);
      const items = task.checklist || [];
      const texts = await translateBatch(items.map(i => i.text || ""));
      if (!cancelled) {
        setTranslatedTitle(ttl);
        setTranslatedParentTitle(tptl);
        setTranslatedPrereqTitle(tpretl);
        setTranslatedChecklistTexts(texts);
      }
    }
    run();
    return () => { cancelled = true; };
  }, [task?.id, task?.title, lang, translate, translateBatch]);

  const isAdmin = currentUser?.role === "admin";
  const myName = currentUser?.display_name || currentUser?.full_name || "";
  const isAssigned = myName && task?.assigned_to &&
    task.assigned_to.split(",").map(s => s.trim()).includes(myName);

  const deriveStatus = (currentStatus, newChecklist) => {
    const total = newChecklist.length;
    const done = newChecklist.filter(c => c.done).length;
    if (currentStatus === "todo") return "in_progress";
    if (currentStatus === "in_progress" && total > 0 && done === total) return "review";
    if (isAdmin && (currentStatus === "done" || currentStatus === "review") && total > 0 && done < total) return "redo_required";
    return currentStatus;
  };

  const toggleCheckItem = (index) => {
    const newChecklist = [...checklist];
    newChecklist[index] = { ...newChecklist[index], done: !newChecklist[index].done };
    setChecklist(newChecklist);
    const newStatus = deriveStatus(task?.status, newChecklist);
    onSave({ ...task, photos, checklist: newChecklist, status: newStatus });
  };

  const handleUploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    const newPhoto = { url: file_url, comment: "" };
    const updatedPhotos = [...photos, newPhoto];
    setPhotos(updatedPhotos);
    await onSave({ ...task, checklist, photos: updatedPhotos });
    setUploading(false);
    e.target.value = "";
  };

  const handleReplaceImage = async (e) => {
    const file = e.target.files?.[0];
    const idx = replacingIdxRef.current;
    if (!file || idx === null) return;
    setReplacingIdx(idx);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    const updatedPhotos = photos.map((p, i) => i === idx ? { ...p, url: file_url } : p);
    setPhotos(updatedPhotos);
    await onSave({ ...task, checklist, photos: updatedPhotos });
    setReplacingIdx(null);
    replacingIdxRef.current = null;
    e.target.value = "";
  };

  const handleSaveComment = async (idx) => {
    const updatedPhotos = photos.map((p, i) => i === idx ? { ...p, comment: commentDraft } : p);
    setPhotos(updatedPhotos);
    setEditingCommentIdx(null);
    await onSave({ ...task, checklist, photos: updatedPhotos });
  };

  const handleDeletePhoto = async (idx) => {
    if (!window.confirm("Remove this photo and its comment? This cannot be undone.")) return;
    const updatedPhotos = photos.filter((_, i) => i !== idx);
    setPhotos(updatedPhotos);
    await onSave({ ...task, checklist, photos: updatedPhotos });
  };

  const handleRequestRedo = async () => {
    if (!prerequisiteTask || !redoNote.trim()) return;
    setSubmittingRedo(true);
    try {
      await base44.entities.Task.update(prerequisiteTask.id, {
        status: "redo_required",
        redo_reason: redoNote.trim(),
      });
      await base44.entities.ShopMessage.create({
        text: `[Redo Request on "${prerequisiteTask.title}"] ${redoNote.trim()}`,
        sender_name: currentUser?.full_name || currentUser?.display_name || "Crew",
        sender_email: currentUser?.email || "",
      });
      setShowRedoForm(false);
      setRedoNote("");
      onClose();
    } finally {
      setSubmittingRedo(false);
    }
  };

  const handleCompleteChecklist = async () => {
    setSubmittingReview(true);
    await onSave({ ...task, photos, checklist, status: "review" });
    setSubmittingReview(false);
    onClose();
  };

  const checklistDone = checklist.filter(c => c.done).length;
  const checklistTotal = checklist.length;
  const allChecked = checklistTotal > 0 && checklistDone === checklistTotal;

  if (!task) return null;

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="overflow-y-auto w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <span>{translatedTitle}</span>
              {parentTask && (
                <span className="text-xs font-normal text-muted-foreground">
                  {t("label.under")}: {translatedParentTitle}
                </span>
              )}
            </div>
            {task.phase && (
              <Badge className={`text-[10px] py-0 font-semibold shrink-0 ${PHASE_COLORS[task.phase].badge}`}>
                {t(`phase.${task.phase}`)}
              </Badge>
            )}
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-5 mt-6">

          {/* Prerequisite banner */}
          {prerequisiteTask && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted border border-border">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              <div className="flex-1 min-w-0">
                <span className="text-xs text-muted-foreground">{t("label.prerequisite")}: </span>
                <span className="text-xs font-semibold truncate">{translatedPrereqTitle}</span>
              </div>
              <Badge className={`text-[10px] px-1.5 py-0 shrink-0 ${statusColors[prerequisiteTask.status] || "bg-slate-100 text-slate-700"}`}>
                {t(`status.${prerequisiteTask.status}`) || prerequisiteTask.status}
              </Badge>
            </div>
          )}

          {/* Description */}
          {task.description && (
            <div>
              <Label className="text-xs text-muted-foreground font-medium">{t("label.description")}</Label>
              <p className="text-sm mt-2">{task.description}</p>
            </div>
          )}

          {/* Status & Priority */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground font-medium">{t("label.status")}</Label>
              <Badge className={`mt-2 capitalize ${statusColors[task.status] || "bg-slate-100 text-slate-700"}`}>
                {t(`status.${task.status}`) || task.status?.replace(/_/g, " ")}
              </Badge>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground font-medium">{t("label.priority")}</Label>
              <Badge variant="outline" className="mt-2 capitalize">{task.priority || "—"}</Badge>
            </div>
          </div>

          {/* Assigned To */}
          <div>
            <Label className="text-xs text-muted-foreground font-medium">{t("label.assigned_to")}</Label>
            <p className="text-sm mt-2">{task.assigned_to || t("label.unassigned")}</p>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            {task.start_date && (
              <div>
                <Label className="text-xs text-muted-foreground font-medium">{t("label.start_date")}</Label>
                <p className="text-sm mt-2">{format(parseISO(task.start_date), "MMM d, yy")}</p>
              </div>
            )}
            {task.end_date && (
              <div>
                <Label className="text-xs text-muted-foreground font-medium">{t("label.end_date")}</Label>
                <p className="text-sm mt-2">{format(parseISO(task.end_date), "MMM d, yy")}</p>
              </div>
            )}
          </div>

          {/* Redo Instructions Alert */}
          {task.status === "redo_required" && task.redo_reason && (
            <div className="flex gap-2.5 p-3 rounded-lg bg-red-50 border border-red-300">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-red-700 mb-1">Redo Instructions:</p>
                <p className="text-sm text-red-800 whitespace-pre-wrap break-words leading-relaxed">{task.redo_reason}</p>
              </div>
            </div>
          )}

          {/* Checklist */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs text-muted-foreground font-medium">{t("label.checklist")}</Label>
              {checklistTotal > 0 && (
                <span className="text-xs text-muted-foreground">{checklistDone}/{checklistTotal}</span>
              )}
            </div>
            <div className="space-y-2">
              {checklist.map((item, i) => (
                <div key={i} className={`flex items-start gap-2 rounded-lg px-2 py-1 transition-colors ${item.problem ? "bg-red-50 border border-red-300" : ""}`}>
                  <Checkbox
                    checked={item.done}
                    onCheckedChange={() => toggleCheckItem(i)}
                    className="mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <span className={`text-sm block ${item.done ? "line-through text-muted-foreground" : ""} ${item.problem ? "text-red-700 font-medium" : ""}`}>
                      {translatedChecklistTexts[i] || item.text}
                      {item.problem && <span className="ml-1.5 text-[10px] font-bold text-red-600 bg-red-100 px-1 py-0.5 rounded">REDO</span>}
                    </span>
                    {item.description && (
                      <span className="text-xs text-muted-foreground block">{item.description}</span>
                    )}
                  </div>
                </div>
              ))}
              {checklistTotal === 0 && (
                <p className="text-xs text-muted-foreground">{t("label.no_checklist")}</p>
              )}
            </div>
          </div>

          {/* Photos */}
          {photos.length > 0 && (
            <div>
              <Label className="text-xs text-muted-foreground font-medium block mb-2">{t("label.photos")}</Label>
              <div className="space-y-2">
                {photos.map((photo, i) => (
                  <div key={i} className="flex gap-2 items-start">
                    <div className="relative shrink-0 w-20 h-20 rounded-lg overflow-hidden bg-muted">
                      <img src={photo.url} alt="" className="w-full h-full object-cover" />
                      {/* Delete button — top-right */}
                      <button
                        className="absolute top-0.5 right-0.5 w-6 h-6 rounded-full bg-red-600/80 flex items-center justify-center"
                        onClick={() => handleDeletePhoto(i)}
                      >
                        <Trash2 className="w-3 h-3 text-white" />
                      </button>
                      {/* Replace button — bottom-right */}
                      <button
                        className="absolute bottom-0.5 right-0.5 w-6 h-6 rounded-full bg-black/60 flex items-center justify-center"
                        onClick={() => { replacingIdxRef.current = i; replaceFileRef.current?.click(); }}
                      >
                        {replacingIdx === i
                          ? <Loader2 className="w-3 h-3 text-white animate-spin" />
                          : <Pencil className="w-3 h-3 text-white" />}
                      </button>
                    </div>
                    <div className="flex-1 min-w-0 pt-0.5">
                      {editingCommentIdx === i ? (
                        <div className="flex items-center gap-1">
                          <input
                            autoFocus
                            className="flex-1 text-xs border border-border rounded px-2 py-1.5 bg-background min-w-0"
                            value={commentDraft}
                            onChange={e => setCommentDraft(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === "Enter") handleSaveComment(i);
                              if (e.key === "Escape") setEditingCommentIdx(null);
                            }}
                            placeholder="Add a comment..."
                          />
                          <button onClick={() => handleSaveComment(i)} className="shrink-0 text-emerald-600 p-1">
                            <Check className="w-4 h-4" />
                          </button>
                          <button onClick={() => setEditingCommentIdx(null)} className="shrink-0 text-muted-foreground p-1">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          className="text-xs text-left w-full text-muted-foreground hover:text-foreground transition-colors leading-snug"
                          onClick={() => { setEditingCommentIdx(i); setCommentDraft(photo.comment || ""); }}
                        >
                          {photo.comment
                            ? <span>{photo.comment}</span>
                            : <span className="italic opacity-50">Tap to add comment...</span>}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Redo request form */}
          {showRedoForm && (
            <div className="space-y-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <Label className="text-xs font-semibold text-red-700">{t("label.redo_describe")}</Label>
              <Textarea
                value={redoNote}
                onChange={(e) => setRedoNote(e.target.value)}
                placeholder="e.g., The mounting brackets are 2 inches off..."
                className="text-sm h-20 bg-white"
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="bg-red-600 hover:bg-red-700 text-white gap-1.5"
                  onClick={handleRequestRedo}
                  disabled={!redoNote.trim() || submittingRedo}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {submittingRedo ? t("btn.submitting") : t("btn.submit_redo")}
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setShowRedoForm(false); setRedoNote(""); }}>
                  {t("btn.cancel")}
                </Button>
              </div>
            </div>
          )}

          {/* Footer actions */}
          <div className="flex gap-2 pt-4 border-t flex-wrap">
            {isAdmin && !isAssigned && task?.status === "review" && (
              <Button
                className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => { onSave({ ...task, photos, checklist, status: "done" }); onClose(); }}
              >
                {t("btn.approve_done")}
              </Button>
            )}
            {isAssigned && task?.status !== "review" && task?.status !== "done" && (
              <Button
                className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={handleCompleteChecklist}
                disabled={!allChecked || submittingReview}
                title={!allChecked ? "Check all items to complete" : "Submit for review"}
              >
                <CheckCircle2 className="w-4 h-4" />
                {submittingReview ? t("btn.submitting") : t("btn.complete_checklist")}
              </Button>
            )}
            {isAdmin && isAssigned && task?.status === "review" && (
              <Button
                className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => { onSave({ ...task, photos, checklist, status: "done" }); onClose(); }}
              >
                {t("btn.approve_done")}
              </Button>
            )}
            {prerequisiteTask && !showRedoForm && (
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 border-red-300 text-red-600 hover:bg-red-50"
                onClick={() => setShowRedoForm(true)}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t("btn.request_redo")}
              </Button>
            )}

            {/* Upload Image button */}
            <label className="cursor-pointer">
              <input type="file" accept="image/*" className="hidden" onChange={handleUploadImage} disabled={uploading} />
              <span className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-sm font-medium border border-input shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground ${uploading ? "opacity-50 pointer-events-none" : ""}`}>
                <Upload className="w-3.5 h-3.5" />
                {uploading ? t("btn.submitting") : t("btn.upload_image")}
              </span>
            </label>
            <input ref={replaceFileRef} type="file" accept="image/*" className="hidden" onChange={handleReplaceImage} />

            <div className="flex-1" />
            <Button variant="outline" onClick={onClose}>{t("btn.close")}</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}