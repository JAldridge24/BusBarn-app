import { differenceInDays, parseISO } from "date-fns";

/**
 * Renders SVG finish-to-start dependency arrows over the Gantt chart.
 * rowPositions: { [taskId]: { midY: number } } — vertical center of each task row
 * Arrow goes from the right edge of predecessor's bar to the left edge of the dependent's bar.
 */
export default function DependencyArrows({ tasks, viewStart, dayWidth, labelWidth, rowPositions }) {
  if (!tasks || tasks.length === 0) return null;

  const taskMap = Object.fromEntries(tasks.map(t => [t.id, t]));
  const arrows = [];

  tasks.forEach(dep => {
    if (!dep.depends_on_id) return;
    const pred = taskMap[dep.depends_on_id];
    if (!pred || !pred.end_date || !dep.start_date) return;

    const predRow = rowPositions[pred.id];
    const depRow = rowPositions[dep.id];
    if (!predRow || !depRow) return;

    const predEndOffset = differenceInDays(parseISO(pred.end_date), viewStart);
    const depStartOffset = differenceInDays(parseISO(dep.start_date), viewStart);

    const x1 = labelWidth + predEndOffset * dayWidth;
    const y1 = predRow.midY;
    const x2 = labelWidth + depStartOffset * dayWidth;
    const y2 = depRow.midY;

    arrows.push({ id: `${pred.id}-${dep.id}`, x1, y1, x2, y2 });
  });

  if (arrows.length === 0) return null;

  return (
    <svg
      className="absolute inset-0 pointer-events-none z-20"
      style={{ width: "100%", height: "100%", overflow: "visible" }}
    >
      <defs>
        <marker id="dep-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
          <path d="M0,0 L0,7 L7,3.5 z" fill="#f59e0b" />
        </marker>
      </defs>
      {arrows.map(a => {
        const midX = (a.x1 + a.x2) / 2;
        return (
          <path
            key={a.id}
            d={`M ${a.x1} ${a.y1} C ${midX} ${a.y1}, ${midX} ${a.y2}, ${a.x2} ${a.y2}`}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.5"
            strokeDasharray="4 3"
            markerEnd="url(#dep-arrow)"
            opacity="0.85"
          />
        );
      })}
    </svg>
  );
}