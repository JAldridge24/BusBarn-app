import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, Bus, Users, ClipboardList, Wrench, LayoutTemplate, CalendarRange, MessageSquare, CheckSquare, ClipboardCheck, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useLanguage } from "@/lib/LanguageContext";
import { useTranslation } from "react-i18next";

const allNavItems = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard },
  { label: "Bus Builds", path: "/builds", icon: Bus },
  { label: "Master Schedule", path: "/schedule", icon: CalendarRange },
  { label: "My Tasks", path: "/my-tasks", icon: CheckSquare },
  { label: "Reviews", path: "/reviews", icon: ClipboardCheck, adminOnly: true },
  { label: "Task Library", path: "/tasks", icon: ClipboardList, adminOnly: true },
  { label: "Checklists", path: "/templates", icon: LayoutTemplate },
  { label: "Users", path: "/users", icon: Users, adminOnly: true },
  { label: "Shop Chat", path: "/chat", icon: MessageSquare },
];

export default function Sidebar() {
  const location = useLocation();
  const { user } = useAuth();
  const { lang, setLanguage } = useLanguage();
  const { t } = useTranslation();
  const isAdmin = user?.role === "admin";
  const myName = user?.display_name || user?.full_name || "";

  const navItems = allNavItems.filter(item => !item.adminOnly || isAdmin);

  // --- Shop Chat unread indicator ---
  const { data: messages = [] } = useQuery({
    queryKey: ["shop-messages-sidebar"],
    queryFn: () => base44.entities.ShopMessage.list("created_date", 50),
    refetchInterval: 10000,
  });
  const isOnChat = location.pathname === "/chat";
  const lastSeenChatCount = isOnChat
    ? messages.length
    : parseInt(sessionStorage.getItem("chatSeenCount") || "0");
  if (isOnChat) sessionStorage.setItem("chatSeenCount", String(messages.length));
  const hasUnreadChat = !isOnChat && messages.length > lastSeenChatCount;

  // --- Tasks new-assignment indicator ---
  const { data: allTasks = [] } = useQuery({
    queryKey: ["tasks-sidebar-notify"],
    queryFn: () => base44.entities.Task.list(),
    refetchInterval: 15000,
    enabled: !!myName,
  });
  const isOnTasks = location.pathname === "/my-tasks";
  const myRedoTasks = allTasks.filter(
    t => t.task_tier === "subtask" && !t.is_template && t.status === "redo_required" &&
    myName && t.assigned_to && t.assigned_to.split(",").map(s => s.trim()).includes(myName)
  );
  const hasRedoTask = myRedoTasks.length > 0;
  const reviewCount = isAdmin ? allTasks.filter(t => t.task_tier === "subtask" && !t.is_template && t.status === "review").length : 0;

  const myAssignedIds = allTasks
    .filter(t => t.task_tier === "subtask" && !t.is_template && t.status !== "done" &&
      myName && t.assigned_to && t.assigned_to.split(",").map(s => s.trim()).includes(myName))
    .map(t => t.id)
    .sort()
    .join(",");
  const seenTaskIds = isOnTasks
    ? myAssignedIds
    : (sessionStorage.getItem("taskSeenIds") || "");
  if (isOnTasks) sessionStorage.setItem("taskSeenIds", myAssignedIds);
  const hasNewTask = !isOnTasks && myAssignedIds !== "" && myAssignedIds !== seenTaskIds;

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-64 bg-sidebar text-sidebar-foreground flex flex-col z-30">
      <div className="p-6 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-sidebar-primary flex items-center justify-center">
            <Wrench className="w-5 h-5 text-sidebar-primary-foreground" />
          </div>
          <div>
            <h1 className="text-white text-lg font-bold tracking-tight">BusBarn</h1>
            <p className="text-white text-base font-light tracking-tight">Build Manager</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        {navItems.map(({ label, path, icon: Icon }) => {
          const isActive = location.pathname === path ||
            (path !== "/" && location.pathname.startsWith(path));
          const showChatDot = path === "/chat" && hasUnreadChat;
          const showTaskDot = path === "/my-tasks" && hasNewTask;
          return (
            <Link
              key={path}
              to={path}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-sidebar-accent text-white"
                  : "text-sidebar-foreground/70 hover:text-white hover:bg-sidebar-accent/50"
              )}
            >
              <Icon className={cn("w-4.5 h-4.5", isActive && "text-sidebar-primary", hasRedoTask && path === "/my-tasks" && "text-red-500")} />
              <span className="flex-1">{label}</span>
              {showChatDot && (
               <span className="w-2 h-2 rounded-full bg-green-400 shrink-0 animate-pulse" />
              )}
              {(showTaskDot || (path === "/my-tasks" && hasRedoTask)) && (
               <span className={`w-2.5 h-2.5 rounded-full shrink-0 animate-pulse ${hasRedoTask ? "bg-red-500 shadow-lg shadow-red-500/50" : "bg-green-400"}`} />
              )}
              {path === "/reviews" && reviewCount > 0 && (
                <span className="min-w-[18px] h-4.5 px-1 rounded-full bg-violet-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  {reviewCount}
                </span>
              )}
              {isActive && <div className="w-1.5 h-1.5 rounded-full bg-sidebar-primary shrink-0" />}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-sidebar-border space-y-3">
        <p className="text-xs text-sidebar-foreground/40">Custom Bus Fabrication</p>
        {/* Language toggle */}
        <div className="flex gap-1.5">
          {["en", "es"].map(l => (
            <button
              key={l}
              onClick={() => setLanguage(l)}
              className={`flex-1 py-1 rounded text-xs font-bold transition-colors ${
                lang === l
                  ? "bg-sidebar-primary text-sidebar-primary-foreground"
                  : "bg-sidebar-accent/30 text-sidebar-foreground/50 hover:bg-sidebar-accent/60 hover:text-white"
              }`}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-sidebar-accent flex items-center justify-center shrink-0">
            <span className="text-xs font-bold text-white">
              {(user?.display_name || user?.full_name || "?").charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-white truncate">{user?.display_name || user?.full_name || user?.email}</p>
            <p className="text-[10px] text-sidebar-foreground/50 capitalize">{user?.role}</p>
          </div>
          <button
            onClick={() => base44.auth.logout()}
            title="Log out"
            className="shrink-0 p-1.5 rounded-md text-sidebar-foreground/50 hover:text-white hover:bg-sidebar-accent/50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}