import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, Loader2, FileText, X } from "lucide-react";
import * as XLSX from "xlsx";

export default function ImportChecklistDialog({ open, onClose, onSave }) {
  const [file, setFile] = useState(null);
  const [checklistName, setChecklistName] = useState("");
  const [phase, setPhase] = useState("general");
  const [parsedItems, setParsedItems] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef();

  const phases = ["general", "electrical", "carpentry", "plumbing", "finishing", "inspection"];

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setParsedItems(null);
    setError("");
  };

  const handleParse = () => {
    if (!file) return;
    setLoading(true);
    setError("");

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

        // Smart column detection: check first 5 rows of col A
        const sample = rows.slice(0, 5);
        const colAHasData = sample.some(row => String(row[0] ?? "").trim() !== "");
        const titleCol = colAHasData ? 0 : 1;
        const descCol = titleCol + 1;

        const items = rows
          .filter((row) => String(row[titleCol] ?? "").trim() !== "")
          .map((row) => ({
            text: String(row[titleCol]).trim(),
            description: String(row[descCol] ?? "").trim(),
            done: false,
          }));

        if (items.length === 0) {
          setError("No items found. Make sure column A or column B has your item titles.");
        } else {
          setParsedItems(items);
        }
      } catch (err) {
        setError("Failed to parse file: " + (err.message || "Unknown error"));
      } finally {
        setLoading(false);
      }
    };
    reader.onerror = () => {
      setError("Could not read the file. Please try again.");
      setLoading(false);
    };
    reader.readAsArrayBuffer(file);
  };

  const handleSave = () => {
    if (!checklistName.trim() || !parsedItems) return;
    onSave({ title: checklistName.trim(), checklist: parsedItems, phase });
    handleClose();
  };

  const handleClose = () => {
    setFile(null);
    setChecklistName("");
    setPhase("electrical");
    setParsedItems(null);
    setError("");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import Checklist from Spreadsheet</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* File Upload */}
          <div>
            <Label>Spreadsheet File</Label>
            <div
              onClick={() => fileRef.current?.click()}
              className="mt-1 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-lg p-6 cursor-pointer hover:border-accent hover:bg-accent/5 transition-all"
            >
              {file ? (
                <div className="flex items-center gap-2 text-sm">
                  <FileText className="w-4 h-4 text-accent" />
                  <span className="font-medium">{file.name}</span>
                  <button onClick={(e) => { e.stopPropagation(); setFile(null); setParsedItems(null); setError(""); }}>
                    <X className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Click to upload a CSV or Excel file</p>
                  <p className="text-xs text-muted-foreground/60">.csv, .xlsx, .xls supported · Column A = Title, Column B = Description</p>
                </>
              )}
            </div>
            <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFileChange} />
          </div>

          {/* Parse Button */}
          {file && !parsedItems && (
            <Button onClick={handleParse} disabled={loading} className="w-full" variant="outline">
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileText className="w-4 h-4 mr-2" />}
              {loading ? "Parsing..." : "Parse File"}
            </Button>
          )}

          {/* Error */}
          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}

          {/* Parsed Preview */}
          {parsedItems && (
            <div>
              <Label>Preview ({parsedItems.length} items)</Label>
              <div className="mt-1 max-h-44 overflow-y-auto border rounded-lg divide-y">
                {parsedItems.map((item, i) => (
                  <div key={i} className="px-3 py-2">
                    <p className="text-sm text-foreground">{item.text}</p>
                    {item.description && <p className="text-xs text-muted-foreground">{item.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Checklist Name and Phase */}
          {parsedItems && (
            <div className="space-y-3">
              <div>
                <Label>Checklist Name *</Label>
                <Input
                  autoFocus
                  placeholder="e.g., Solar Panel Install"
                  value={checklistName}
                  onChange={(e) => setChecklistName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSave()}
                />
              </div>
              <div>
                <Label>Select Phase *</Label>
                <Select value={phase} onValueChange={setPhase}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {phases.map(p => (
                      <SelectItem key={p} value={p}>
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!parsedItems || !checklistName.trim()}>
            Save Checklist
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}