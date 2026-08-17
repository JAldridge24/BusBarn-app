// Centralized phase color palette and tinted badge styling
// Order here defines display order across all UI components
export const PHASE_COLORS = {
  general: {
    hex: "#10b981",
    label: "General",
    badge: "bg-emerald-100 text-emerald-700",
    darkText: "#065f46"
  },
  exterior: {
    hex: "#ff66c4",
    label: "Exterior",
    badge: "bg-pink-100 text-pink-700",
    darkText: "#831843"
  },
  electrical: {
    hex: "#f59e0b",
    label: "Electrical",
    badge: "bg-amber-100 text-amber-700",
    darkText: "#78350f"
  },
  carpentry: {
    hex: "#f97316",
    label: "Carpentry",
    badge: "bg-orange-100 text-orange-700",
    darkText: "#7c2d12"
  },
  plumbing: {
    hex: "#3b82f6",
    label: "Plumbing",
    badge: "bg-blue-100 text-blue-700",
    darkText: "#1e3a8a"
  },
  finishing: {
    hex: "#8b5cf6",
    label: "Finishing",
    badge: "bg-violet-100 text-violet-700",
    darkText: "#4c1d95"
  },
  inspection: {
    hex: "#06b6d4",
    label: "Inspection",
    badge: "bg-cyan-100 text-cyan-700",
    darkText: "#164e63"
  }
};

// Ordered phase keys for timeline and legend display
export const PHASE_ORDER = Object.keys(PHASE_COLORS);

// Legacy grey config for Templates/Checklists only
export const TEMPLATE_BADGE = "bg-slate-100 text-slate-600";

export const getPhaseConfig = (phase) => {
  return PHASE_COLORS[phase] || PHASE_COLORS.general;
};

export const getPhaseLabel = (phase) => {
  return getPhaseConfig(phase).label;
};