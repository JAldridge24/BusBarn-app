import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, Bus, CheckSquare, MessageSquare, ClipboardCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/AuthContext";

const adminNavItems = [
  { label: "Home",     path: "/",         icon: LayoutDashboard },
  { label: "Builds",   path: "/builds",   icon: Bus },
  { label: "My Tasks", path: "/my-tasks", icon: CheckSquare },
  { label: "Reviews",  path: "/reviews",  icon: ClipboardCheck },
  { label: "Chat",     path: "/chat",     icon: MessageSquare },
];

const crewNavItems = [
  { label: "Home",     path: "/",         icon: LayoutDashboard },
  { label: "Builds",   path: "/builds",   icon: Bus },
  { label: "My Tasks", path: "/my-tasks", icon: CheckSquare },
  { label: "Chat",     path: "/chat",     icon: MessageSquare },
];

export default function MobileNav() {
  const location = useLocation();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const navItems = isAdmin ? adminNavItems : crewNavItems;

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-card border-t border-border z-30">
      <nav className="flex justify-around py-2">
        {navItems.map(({ label, path, icon: Icon }) => {
          const isActive = location.pathname === path ||
            (path !== "/" && location.pathname.startsWith(path));
          return (
            <Link
              key={path}
              to={path}
              className={cn(
                "flex flex-col items-center gap-1 px-3 py-1 text-xs font-medium transition-colors",
                isActive ? "text-accent" : "text-muted-foreground"
              )}
            >
              <Icon className="w-5 h-5" />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}