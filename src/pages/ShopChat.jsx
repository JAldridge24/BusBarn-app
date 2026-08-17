import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Send, Plus, Archive, Trash2, CheckSquare, MessageSquare, X, Menu } from "lucide-react";
import { format, isToday, isYesterday } from "date-fns";
import { cn } from "@/lib/utils";

function getInitials(name) {
  if (!name) return "?";
  return name.trim().split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase();
}

function getAvatarColor(name) {
  const colors = ["bg-amber-500","bg-orange-500","bg-blue-500","bg-violet-500","bg-emerald-500","bg-rose-500","bg-cyan-500"];
  if (!name) return colors[0];
  const idx = name.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) % colors.length;
  return colors[idx];
}

function formatTimestamp(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isToday(d)) return format(d, "h:mm a");
  if (isYesterday(d)) return `Yesterday ${format(d, "h:mm a")}`;
  return format(d, "MMM d, h:mm a");
}

function MessageBubble({ message, isOwn }) {
  return (
    <div className={cn("flex gap-3 group", isOwn && "flex-row-reverse")}>
      <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 mt-1", getAvatarColor(message.sender_name))}>
        {getInitials(message.sender_name)}
      </div>
      <div className={cn("max-w-[70%] space-y-1", isOwn && "items-end flex flex-col")}>
        <div className={cn("flex items-baseline gap-2", isOwn && "flex-row-reverse")}>
          <span className="text-xs font-semibold">{message.sender_name}</span>
          <span className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
            {formatTimestamp(message.created_date)}
          </span>
        </div>
        <div className={cn(
          "px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed",
          isOwn ? "bg-primary text-primary-foreground rounded-tr-sm" : "bg-card border border-border rounded-tl-sm"
        )}>
          {message.text}
        </div>
      </div>
    </div>
  );
}

function NewThreadModal({ builds, onClose, onSave }) {
  const [name, setName] = useState("");
  const [buildId, setBuildId] = useState("");

  const handleSave = () => {
    if (!name.trim()) return;
    const build = builds.find(b => b.id === buildId);
    onSave({ name: name.trim(), bus_build_id: buildId || null, bus_build_name: build?.name || "" });
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-lg">New Chat Thread</h2>
          <button onClick={onClose}><X className="w-4 h-4 text-muted-foreground" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Thread Name *</label>
            <Input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Solar Panel Wiring Query"
              onKeyDown={e => e.key === "Enter" && handleSave()}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Link to Build (optional)</label>
            <select
              value={buildId}
              onChange={e => setBuildId(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">— No build —</option>
              {builds.map(b => (
                <option key={b.id} value={b.id}>{b.name}{b.client ? ` · ${b.client}` : ""}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex gap-2 justify-end pt-1">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!name.trim()}>Create Thread</Button>
        </div>
      </div>
    </div>
  );
}

const statusBadge = {
  active:    "bg-emerald-100 text-emerald-700",
  concluded: "bg-amber-100 text-amber-700",
  archived:  "bg-slate-100 text-slate-500",
};

export default function ShopChat() {
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedThreadId, setSelectedThreadId] = useState(null);
  const [text, setText] = useState("");
  const [showNewThread, setShowNewThread] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const bottomRef = useRef(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const isAdmin = currentUser?.role === "admin";

  const { data: builds = [] } = useQuery({
    queryKey: ["builds"],
    queryFn: () => base44.entities.BusBuild.list("-created_date"),
  });
  const activeBuilds = builds.filter(b => !b.archived && b.status !== "completed");

  const { data: threads = [] } = useQuery({
    queryKey: ["chat-threads"],
    queryFn: () => base44.entities.ChatThread.list("-created_date"),
    refetchInterval: 10000,
  });

  const { data: allMessages = [] } = useQuery({
    queryKey: ["shop-messages"],
    queryFn: () => base44.entities.ShopMessage.list("created_date", 500),
    refetchInterval: 5000,
  });

  // Real-time subscriptions
  useEffect(() => {
    const u1 = base44.entities.ShopMessage.subscribe(() => queryClient.invalidateQueries({ queryKey: ["shop-messages"] }));
    const u2 = base44.entities.ChatThread.subscribe(() => queryClient.invalidateQueries({ queryKey: ["chat-threads"] }));
    return () => { u1(); u2(); };
  }, [queryClient]);

  // Auto-select first thread
  useEffect(() => {
    if (threads.length > 0 && !selectedThreadId) {
      setSelectedThreadId(threads[0].id);
    }
  }, [threads]);

  // Scroll to bottom on new messages in selected thread
  const threadMessages = allMessages.filter(m => m.thread_id === selectedThreadId);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threadMessages.length]);

  const createThread = useMutation({
    mutationFn: (data) => base44.entities.ChatThread.create({ ...data, created_by_name: currentUser?.full_name || currentUser?.email }),
    onSuccess: (newThread) => {
      queryClient.invalidateQueries({ queryKey: ["chat-threads"] });
      setSelectedThreadId(newThread.id);
      setShowNewThread(false);
    },
  });

  const updateThread = useMutation({
    mutationFn: ({ id, data }) => base44.entities.ChatThread.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["chat-threads"] }),
  });

  const deleteThread = useMutation({
    mutationFn: (id) => base44.entities.ChatThread.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-threads"] });
      setSelectedThreadId(null);
    },
  });

  const sendMessage = useMutation({
    mutationFn: (msg) => base44.entities.ShopMessage.create(msg),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shop-messages"] });
      setText("");
    },
  });

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || !currentUser || !selectedThreadId) return;
    sendMessage.mutate({
      text: trimmed,
      sender_name: currentUser.full_name || currentUser.email,
      sender_email: currentUser.email,
      thread_id: selectedThreadId,
    });
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const selectedThread = threads.find(t => t.id === selectedThreadId);

  // Group messages by day for dividers
  const grouped = [];
  let lastDay = null;
  threadMessages.forEach(msg => {
    const day = msg.created_date ? format(new Date(msg.created_date), "yyyy-MM-dd") : "unknown";
    if (day !== lastDay) {
      const d = new Date(msg.created_date);
      const label = isToday(d) ? "Today" : isYesterday(d) ? "Yesterday" : format(d, "MMMM d, yyyy");
      grouped.push({ type: "divider", label, key: `div-${day}` });
      lastDay = day;
    }
    grouped.push({ type: "message", msg, key: msg.id });
  });

  // Last message per thread for sidebar preview
  const lastMsgByThread = {};
  allMessages.forEach(m => {
    if (!lastMsgByThread[m.thread_id] || new Date(m.created_date) > new Date(lastMsgByThread[m.thread_id].created_date)) {
      lastMsgByThread[m.thread_id] = m;
    }
  });

  const handleSelectThread = (threadId) => {
    setSelectedThreadId(threadId);
    setSidebarOpen(false);
  };

  return (
    <div className="flex h-[calc(100svh-10rem)] md:h-[calc(100vh-8rem)] gap-0 rounded-xl overflow-hidden border border-border bg-card shadow-sm relative">

      {/* Mobile overlay backdrop */}
      {sidebarOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/40 z-20"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={cn(
        "flex flex-col border-r border-border bg-background z-30 transition-transform duration-200",
        // Desktop: always visible, fixed width
        "md:relative md:translate-x-0 md:w-72 md:shrink-0",
        // Mobile: absolute overlay, slides in/out — solid bg + right shadow
        "absolute inset-y-0 left-0 w-72 shadow-[4px_0_16px_rgba(0,0,0,0.12)]",
        sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0 md:shadow-none"
      )}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <span className="font-semibold text-sm">Shop Chat</span>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setShowNewThread(true)}>
              <Plus className="w-3 h-3" /> New
            </Button>
            <Button size="sm" variant="ghost" className="h-7 w-7 md:hidden" onClick={() => setSidebarOpen(false)}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {threads.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-xs gap-2 p-4 text-center">
              <MessageSquare className="w-6 h-6 opacity-30" />
              <p>No threads yet.<br />Click <strong>New</strong> to start one.</p>
            </div>
          ) : (
            threads.map(thread => {
              const last = lastMsgByThread[thread.id];
              const isSelected = thread.id === selectedThreadId;
              return (
                <button
                  key={thread.id}
                  onClick={() => handleSelectThread(thread.id)}
                  className={cn(
                    "w-full text-left px-4 py-3 border-b border-border/50 transition-colors hover:bg-muted/60",
                    isSelected && "bg-muted"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="font-medium text-sm truncate flex-1">{thread.name}</span>
                    {thread.status !== "active" && (
                      <span className={cn("text-[10px] px-1.5 py-0 rounded-full font-medium shrink-0", statusBadge[thread.status])}>
                        {thread.status}
                      </span>
                    )}
                  </div>
                  {thread.bus_build_name && (
                    <p className="text-[11px] text-muted-foreground truncate">{thread.bus_build_name}</p>
                  )}
                  {last && (
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                      <span className="font-medium">{last.sender_name?.split(" ")[0]}:</span> {last.text}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {!selectedThread ? (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-2">
            <Button size="icon" variant="ghost" className="md:hidden absolute top-3 left-3" onClick={() => setSidebarOpen(true)}>
              <Menu className="w-5 h-5" />
            </Button>
            <MessageSquare className="w-10 h-10 opacity-20" />
            <p className="font-medium">Select a thread to start chatting</p>
          </div>
        ) : (
          <>
            {/* Thread header */}
            <div className="flex items-center justify-between px-3 py-3 border-b border-border bg-card">
              <div className="flex items-center gap-2 min-w-0">
                <Button size="icon" variant="ghost" className="md:hidden h-8 w-8 shrink-0" onClick={() => setSidebarOpen(true)}>
                  <Menu className="w-4 h-4" />
                </Button>
                <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-sm truncate">{selectedThread.name}</h2>
                  {selectedThread.status !== "active" && (
                    <Badge className={cn("text-[10px] py-0", statusBadge[selectedThread.status])}>
                      {selectedThread.status}
                    </Badge>
                  )}
                </div>
                {selectedThread.bus_build_name && (
                  <p className="text-xs text-muted-foreground">Build: {selectedThread.bus_build_name}</p>
                )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {/* Crew: Conclude button */}
                {!isAdmin && selectedThread.status === "active" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1 text-amber-600 border-amber-300 hover:bg-amber-50"
                    onClick={() => updateThread.mutate({ id: selectedThread.id, data: { status: "concluded" } })}
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    Conclude
                  </Button>
                )}

                {/* Admin: Archive + Delete */}
                {isAdmin && (
                  <>
                    {selectedThread.status !== "archived" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground"
                        onClick={() => updateThread.mutate({ id: selectedThread.id, data: { status: "archived" } })}
                      >
                        <Archive className="w-3.5 h-3.5" />
                        Archive
                      </Button>
                    )}
                    {selectedThread.status === "archived" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs gap-1"
                        onClick={() => updateThread.mutate({ id: selectedThread.id, data: { status: "active" } })}
                      >
                        Restore
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        if (window.confirm("Delete this thread and all its messages?")) deleteThread.mutate(selectedThread.id);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {threadMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-sm gap-2">
                  <span className="text-3xl">💬</span>
                  <p className="font-medium">No messages yet</p>
                  <p className="text-xs">Be the first to say something!</p>
                </div>
              ) : (
                grouped.map(item =>
                  item.type === "divider" ? (
                    <div key={item.key} className="flex items-center gap-3 my-4">
                      <div className="flex-1 h-px bg-border" />
                      <span className="text-[11px] text-muted-foreground font-medium px-2">{item.label}</span>
                      <div className="flex-1 h-px bg-border" />
                    </div>
                  ) : (
                    <MessageBubble
                      key={item.key}
                      message={item.msg}
                      isOwn={currentUser && item.msg.sender_email === currentUser.email}
                    />
                  )
                )
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            {selectedThread.status === "active" ? (
              <div className="p-3 border-t border-border flex gap-2 items-end">
                <Textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={currentUser ? "Type a message… (Enter to send)" : "Loading…"}
                  disabled={!currentUser || sendMessage.isPending}
                  className="resize-none min-h-[44px] max-h-28"
                  rows={1}
                />
                <Button
                  onClick={handleSend}
                  disabled={!text.trim() || !currentUser || sendMessage.isPending}
                  size="icon"
                  className="h-11 w-11 shrink-0"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <div className="p-3 border-t border-border text-center text-xs text-muted-foreground bg-muted/30">
                This thread is {selectedThread.status} · no new messages can be sent
                {isAdmin && selectedThread.status !== "active" && (
                  <button
                    className="ml-2 text-primary underline"
                    onClick={() => updateThread.mutate({ id: selectedThread.id, data: { status: "active" } })}
                  >
                    Reopen
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {showNewThread && (
        <NewThreadModal
          builds={activeBuilds}
          onClose={() => setShowNewThread(false)}
          onSave={(data) => createThread.mutate(data)}
        />
      )}
    </div>
  );
}