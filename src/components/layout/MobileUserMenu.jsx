import { useState } from "react";
import { LogOut } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { useLanguage } from "@/lib/LanguageContext";
import { useTranslation } from "react-i18next";

export default function MobileUserMenu() {
  const { user } = useAuth();
  const { lang, setLanguage } = useLanguage();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const displayName = user?.display_name || user?.full_name || user?.email || "?";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <>
      {/* Avatar trigger */}
      <button
        onClick={() => setOpen(true)}
        className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0"
      >
        <span className="text-xs font-bold text-primary-foreground">{initial}</span>
      </button>

      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Slide-out panel */}
      <div
        className={`fixed top-0 right-0 bottom-0 w-72 bg-sidebar z-50 flex flex-col shadow-2xl transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* User info at top */}
        <div className="p-6 border-b border-sidebar-border flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-sidebar-accent flex items-center justify-center shrink-0">
            <span className="text-base font-bold text-white">{initial}</span>
          </div>
          <div className="min-w-0">
            <p className="text-white font-semibold truncate">{displayName}</p>
            <p className="text-sidebar-foreground/50 text-xs capitalize">{user?.role}</p>
          </div>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Language toggle */}
        <div className="px-4 py-3 border-t border-sidebar-border">
          <p className="text-xs text-sidebar-foreground/40 mb-2">{t("label.language")}</p>
          <div className="flex gap-2">
            {["en", "es"].map(l => (
              <button
                key={l}
                onClick={() => setLanguage(l)}
                className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors ${
                  lang === l
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "bg-sidebar-accent/30 text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-white"
                }`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Logout at bottom */}
        <div className="p-4 pb-24 border-t border-sidebar-border">
          <button
            onClick={() => base44.auth.logout()}
            className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-sidebar-foreground/70 hover:text-white hover:bg-sidebar-accent/50 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">{t("btn.log_out")}</span>
          </button>
        </div>
      </div>
    </>
  );
}