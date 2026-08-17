import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import MyWorkView from "@/components/tasks/MyWorkView";

export default function MyTasks() {
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  if (!currentUser) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Tasks</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Your active tasks across all current bus builds
        </p>
      </div>
      <MyWorkView currentUser={currentUser} />
    </div>
  );
}