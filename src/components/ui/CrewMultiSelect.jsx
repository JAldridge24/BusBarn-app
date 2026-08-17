import { useState, useRef, useEffect } from "react";
import { X, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export default function CrewMultiSelect({ crew = [], value = "", onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef(null);
  const searchRef = useRef(null);

  // Parse comma-separated string to array
  const selected = value ? value.split(",").map(s => s.trim()).filter(Boolean) : [];

  const filteredCrew = crew.filter(m => {
    const name = m.display_name || m.full_name || m.email || "";
    return name.toLowerCase().includes(search.toLowerCase());
  });

  const toggleMember = (name) => {
    const next = selected.includes(name)
      ? selected.filter(n => n !== name)
      : [...selected, name];
    onChange(next.join(", "));
    setSearch("");
    setOpen(false);
  };

  const removeMember = (name, e) => {
    e.stopPropagation();
    onChange(selected.filter(n => n !== name).join(", "));
  };

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger box */}
      <div
        onClick={() => setOpen(v => !v)}
        className={cn(
          "min-h-9 w-full flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-input bg-transparent text-sm cursor-pointer transition-colors",
          open ? "ring-1 ring-ring border-ring" : "hover:border-ring/50"
        )}
      >
        {selected.length === 0 && (
          <span className="text-muted-foreground text-sm">Assign crew…</span>
        )}
        {selected.map(name => (
          <span
            key={name}
            className="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs font-medium px-2 py-0.5 rounded-full"
          >
            {name}
            <button
              onMouseDown={e => removeMember(name, e)}
              className="hover:text-destructive transition-colors"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </span>
        ))}
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground ml-auto shrink-0 transition-transform", open && "rotate-180")} />
      </div>

      {/* Dropdown */}
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-border bg-popover shadow-md overflow-hidden">
          {/* Search */}
          <div className="flex items-center gap-2 px-2 py-1.5 border-b border-border">
            <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <input
              ref={searchRef}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search…"
              className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
            />
          </div>
          {/* List */}
          <div style={{ maxHeight: 200, overflowY: "auto" }}>
            {filteredCrew.length === 0 ? (
              <p className="text-xs text-muted-foreground px-3 py-2">No users found</p>
            ) : (
              filteredCrew.map(m => {
                const name = m.display_name || m.full_name || m.email || "";
                const isSelected = selected.includes(name);
                return (
                  <div
                    key={m.id}
                    onClick={() => toggleMember(name)}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 text-sm cursor-pointer transition-colors",
                      isSelected
                        ? "bg-primary/10 text-primary font-medium"
                        : "hover:bg-accent/50 text-foreground"
                    )}
                  >
                    <div className={cn(
                      "w-5 h-5 rounded border flex items-center justify-center shrink-0",
                      isSelected ? "bg-primary border-primary" : "border-border"
                    )}>
                      {isSelected && <span className="text-white text-[10px] font-bold">✓</span>}
                    </div>
                    {name}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}