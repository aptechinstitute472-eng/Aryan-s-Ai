import type {MissionSubtask} from './schemas';

/* ---------- MODULES 08, 09, 10: PARALLEL / SEQUENTIAL & DEPENDENCY GRAPH ---------- */

export interface DependencyValidationResult {
  valid: boolean;
  error?: string;
  topologicalOrder: number[];
}

/**
 * Validates DAG dependencies: rejects missing dependency references, self-loops,
 * and cycles, returning topological stepNumber execution order.
 */
export function validateDependencyGraph(
  subtasks: MissionSubtask[],
): DependencyValidationResult {
  const byStep = new Map<number, MissionSubtask>();
  for (const s of subtasks) {
    if (byStep.has(s.stepNumber)) {
      return {
        valid: false,
        error: `Duplicate stepNumber ${s.stepNumber} in mission graph.`,
        topologicalOrder: [],
      };
    }
    byStep.set(s.stepNumber, s);
  }

  const inDegree = new Map<number, number>();
  const dependents = new Map<number, number[]>();

  for (const s of subtasks) {
    inDegree.set(s.stepNumber, 0);
    dependents.set(s.stepNumber, []);
  }

  for (const s of subtasks) {
    for (const dep of s.dependsOn) {
      if (dep === s.stepNumber) {
        return {
          valid: false,
          error: `Subtask #${s.stepNumber} cannot depend on itself.`,
          topologicalOrder: [],
        };
      }
      if (!byStep.has(dep)) {
        return {
          valid: false,
          error: `Subtask #${s.stepNumber} depends on missing step #${dep}.`,
          topologicalOrder: [],
        };
      }
      inDegree.set(s.stepNumber, (inDegree.get(s.stepNumber) ?? 0) + 1);
      dependents.get(dep)!.push(s.stepNumber);
    }
  }

  const queue: number[] = [];
  for (const [step, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(step);
  }
  queue.sort((a, b) => a - b);

  const order: number[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    order.push(current);
    for (const next of dependents.get(current) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) {
        queue.push(next);
        queue.sort((a, b) => a - b);
      }
    }
  }

  if (order.length !== subtasks.length) {
    return {
      valid: false,
      error: 'Circular dependency detected in mission subtask graph.',
      topologicalOrder: [],
    };
  }

  return {valid: true, topologicalOrder: order};
}

/**
 * Returns all pending subtasks whose prerequisite stepNumbers have all completed.
 */
export function getReadySubtasks(subtasks: MissionSubtask[]): MissionSubtask[] {
  const statusByStep = new Map<number, MissionSubtask['status']>();
  for (const s of subtasks) {
    statusByStep.set(s.stepNumber, s.status);
  }

  return subtasks.filter((task) => {
    if (task.status !== 'pending' && task.status !== 'ready') return false;
    return task.dependsOn.every((dep) => statusByStep.get(dep) === 'completed');
  });
}

/**
 * Marks any pending subtasks that depend on failed/blocked/rejected/cancelled
 * upstream steps as `blocked` so the runner never hangs or violates dependencies.
 */
export function propagateBlockedDependencies(
  subtasks: MissionSubtask[],
): MissionSubtask[] {
  let changed = true;
  const updated = subtasks.map((s) => ({...s}));

  while (changed) {
    changed = false;
    const statusByStep = new Map(updated.map((s) => [s.stepNumber, s.status]));

    for (const task of updated) {
      if (task.status !== 'pending' && task.status !== 'ready') continue;
      const failedDep = task.dependsOn.find((dep) => {
        const st = statusByStep.get(dep);
        return st === 'failed' || st === 'blocked' || st === 'cancelled';
      });
      if (failedDep !== undefined) {
        task.status = 'blocked';
        task.errorMessage = `Blocked because prerequisite Step #${failedDep} did not complete.`;
        changed = true;
      }
    }
  }

  return updated;
}

/**
 * Groups subtasks into execution waves (Wave 0 = no dependencies, Wave 1 = depends on Wave 0, etc.)
 * for visual DAG inspection in Mission Control.
 */
export function computeExecutionWaves(
  subtasks: MissionSubtask[],
): MissionSubtask[][] {
  const levelMap = new Map<number, number>();
  const validation = validateDependencyGraph(subtasks);
  const order = validation.valid
    ? validation.topologicalOrder
    : subtasks.map((s) => s.stepNumber);

  const byStep = new Map(subtasks.map((s) => [s.stepNumber, s]));
  for (const stepNum of order) {
    const task = byStep.get(stepNum);
    if (!task) continue;
    if (task.dependsOn.length === 0) {
      levelMap.set(stepNum, 0);
    } else {
      const maxDep = Math.max(
        ...task.dependsOn.map((d) => levelMap.get(d) ?? 0),
      );
      levelMap.set(stepNum, maxDep + 1);
    }
  }

  const maxWave = Math.max(0, ...Array.from(levelMap.values()));
  const waves: MissionSubtask[][] = Array.from({length: maxWave + 1}, () => []);
  for (const task of subtasks) {
    const w = levelMap.get(task.stepNumber) ?? 0;
    waves[w].push(task);
  }
  return waves.filter((w) => w.length > 0);
}
