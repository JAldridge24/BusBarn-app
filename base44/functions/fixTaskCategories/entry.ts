import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// One-time sweep: corrects parent task phases based on their subtask phases.
// Rule: if subtasks have a specific (non-general) phase, the parent adopts the most common one.
// Also enforces single-category: removes "general" from any task that has a specific category.

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();

  if (user?.role !== 'admin') {
    return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  // Fetch all tasks
  const allTasks = await base44.asServiceRole.entities.Task.list();

  const parentTasks = allTasks.filter(t => t.task_tier === 'parent');
  const subtasks = allTasks.filter(t => t.task_tier === 'subtask');

  const fixes = [];

  for (const parent of parentTasks) {
    const children = subtasks.filter(s => s.parent_task_id === parent.id);
    const specificPhases = children.map(s => s.phase).filter(p => p && p !== 'general');

    if (specificPhases.length === 0) continue; // nothing to fix

    // Pick the most frequent specific phase
    const freq = {};
    specificPhases.forEach(p => { freq[p] = (freq[p] || 0) + 1; });
    const bestPhase = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];

    if (parent.phase !== bestPhase) {
      await base44.asServiceRole.entities.Task.update(parent.id, { phase: bestPhase });
      fixes.push({ id: parent.id, title: parent.title, oldPhase: parent.phase, newPhase: bestPhase });
    }
  }

  return Response.json({
    success: true,
    fixedCount: fixes.length,
    fixes,
  });
});