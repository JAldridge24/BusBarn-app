import { Card } from "@/components/ui/card";
import { Bus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";

const SHOP_CAPACITY = 6; // adjust to actual bay/capacity count

export default function ShopLoadMeter({ builds }) {
  const activeBuilds = builds.filter(b => !b.archived && b.status !== "completed");
  const count = activeBuilds.length;
  const pct = Math.min(Math.round((count / SHOP_CAPACITY) * 100), 100);

  const color =
    pct >= 90 ? "bg-red-500" :
    pct >= 65 ? "bg-amber-400" :
    "bg-emerald-500";

  const label =
    pct >= 90 ? "At Capacity" :
    pct >= 65 ? "Getting Full" :
    "Good Capacity";

  const labelColor =
    pct >= 90 ? "text-red-600" :
    pct >= 65 ? "text-amber-600" :
    "text-emerald-600";

  return (
    <Card className="p-5 border-0 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Bus className="w-4 h-4 text-primary" />
          </div>
          <p className="font-semibold text-sm">Shop Load</p>
        </div>
        <span className={cn("text-xs font-semibold", labelColor)}>{label}</span>
      </div>

      <div className="flex items-end gap-1 mb-3">
        <span className="text-3xl font-bold tracking-tight">{count}</span>
        <span className="text-muted-foreground text-sm mb-1">/ {SHOP_CAPACITY} bays</span>
      </div>

      {/* Segmented bay meter */}
      <div className="flex gap-1.5">
        {Array.from({ length: SHOP_CAPACITY }).map((_, i) => (
          <div
            key={i}
            className={cn(
              "flex-1 h-4 rounded-sm transition-all",
              i < count ? color : "bg-muted"
            )}
          />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {activeBuilds.map(b => (
          <Link key={b.id} to={`/builds/${b.id}`}>
            <span className="text-[10px] bg-muted px-2 py-0.5 rounded-full text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer truncate max-w-[120px] inline-block">
              {b.name}
            </span>
          </Link>
        ))}
      </div>
    </Card>
  );
}