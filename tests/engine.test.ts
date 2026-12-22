import {NextRequest} from 'next/server';
import {beforeEach, describe, expect, it} from 'vitest';
import {POST as brainPost} from '@/app/api/nova/brain/route';
import {GET as healthGet} from '@/app/api/nova/health/route';
import {POST as routePost} from '@/app/api/nova/route/route';
import {POST as verifyPost} from '@/app/api/nova/verify/route';
import {SPECIALIZED_AGENTS, createDefaultAgentConfigs} from '@/lib/nova/agents';
import {
  BrainApiRequestSchema,
  ChatApiRequestSchema,
  LoopGuardError,
  MissionWorkingMemoryStore,
  RouteApiRequestSchema,
  UnauthorizedAgentChannelError,
  VerifyApiRequestSchema,
  approveSubtaskGate,
  buildCapabilityRegistry,
  buildFinalMissionReport,
  buildSharedTaskContext,
  computeExecutionWaves,
  createAgentHandoff,
  createCollaborationMessage,
  createMissionPlan,
  detectOutputConflicts,
  executeAutonomousMission,
  propagateBlockedDependencies,
  redactSensitiveTokens,
  rejectSubtaskGate,
  selectBestAgentForSubtask,
  validateDependencyGraph,
  type MissionExecutionRun,
  type MissionSubtask,
  type ResourceUsageSnapshot,
} from '@/lib/nova/engine';
import type {AgentDefinition} from '@/lib/nova/types';

function makeBaseBudget(maxCalls = 16, maxTokens = 60000): ResourceUsageSnapshot {
  return {
    totalCalls: 0,
    successfulCalls: 0,
    failedCalls: 0,
    rateLimitHits: 0,
    totalLatencyMs: 0,
    estimatedTokens: 0,
    actualTokens: 0,
    freeModelsUsed: [],
    paidModelsBlocked: true,
    maxCallsBudget: maxCalls,
    maxTokensBudget: maxTokens,
    budgetExceeded: false,
  };
}

function makeSubtask(overrides: Partial<MissionSubtask> & {stepNumber: number}): MissionSubtask {
  return {
    id: `st_${overrides.stepNumber}`,
    correlationId: `corr_${overrides.stepNumber}`,
    stepNumber: overrides.stepNumber,
    title: overrides.title ?? `Step ${overrides.stepNumber}`,
    objective: overrides.objective ?? `Objective for step ${overrides.stepNumber}`,
    instructions: overrides.instructions ?? `Instructions for step ${overrides.stepNumber}`,
    expectedOutput: overrides.expectedOutput ?? 'Structured deliverable',
    agentId: overrides.agentId ?? 'developer',
    fallbackAgentId: overrides.fallbackAgentId ?? 'manager',
    category: overrides.category ?? 'Engineering',
    dependsOn: overrides.dependsOn ?? [],
    priority: overrides.priority ?? 'normal',
    sensitiveAction: overrides.sensitiveAction ?? false,
    sensitiveReason: overrides.sensitiveReason,
    approvalStatus: overrides.approvalStatus ?? 'not_required',
    status: overrides.status ?? 'pending',
    retryCount: overrides.retryCount ?? 0,
    maxRetries: overrides.maxRetries ?? 2,
    timeoutMs: overrides.timeoutMs ?? 5000,
    output: overrides.output,
    errorMessage: overrides.errorMessage,
  };
}

describe('Aryans.AgenTs — 20-Module Autonomous Multi-Agent Engine', () => {
  const defaultConfigs = createDefaultAgentConfigs();
  const baseRegistry = buildCapabilityRegistry(SPECIALIZED_AGENTS, defaultConfigs, {});

  it('Module 01 & 03: builds capability registry (built-in + custom) and respects disabled/error filters', () => {
    const customUnit: AgentDefinition = {
      id: 'custom_qa',
      name: 'QA Bot',
      shortName: 'QA',
      specialty: 'Automated Testing & Playwright Verification',
      responsibility: 'Run end-to-end verification tests and contract checks.',
      description: 'QA specialist',
      accent: 'blue',
      icon: 'code',
      defaultThinkingLevel: 'medium',
      defaultDirective: 'Verify end-to-end workflows.',
      capabilities: ['playwright', 'regression testing', 'contract assertions'],
      routingSignals: ['qa', 'e2e', 'playwright', 'test suite'],
      outputContract: 'Test coverage report.',
      freeTierCapability: 'Runs Playwright specs and unit assertions.',
      futureAdapters: ['CI runners', 'Report publishers'],
      requiresApiConfig: true,
      isCustom: true,
    };

    const configs = {
      ...defaultConfigs,
      developer: {...defaultConfigs.developer, enabled: false},
    };

    const registry = buildCapabilityRegistry(
      [...SPECIALIZED_AGENTS, customUnit],
      configs,
      {security: {agentId: 'security', status: 'Error', reason: 'Simulated error'}},
    );

    expect(registry).toHaveLength(11);
    const customRec = registry.find((r) => r.agentId === 'custom_qa');
    expect(customRec?.isCustom).toBe(true);
    expect(customRec?.enabled).toBe(true);
    expect(registry.find((r) => r.agentId === 'security')?.availability).toBe('error');

    const pick = selectBestAgentForSubtask('Write an e2e playwright test suite', registry);
    expect(pick.selectedAgentId).toBe('custom_qa');
    expect(pick.selectedAgentId).not.toBe('developer');
  });

  it('Module 02, 08, 09, 10: runs parallel branches concurrently while respecting sequential DAG waves', async () => {
    const subtasks: MissionSubtask[] = [
      makeSubtask({
        stepNumber: 1,
        title: 'Research auth threats',
        agentId: 'research',
        dependsOn: [],
      }),
      makeSubtask({
        stepNumber: 2,
        title: 'Design API architecture',
        agentId: 'developer',
        dependsOn: [],
      }),
      makeSubtask({
        stepNumber: 3,
        title: 'Consolidate security design',
        agentId: 'security',
        dependsOn: [1, 2],
      }),
    ];

    const waves = computeExecutionWaves(subtasks);
    expect(waves).toHaveLength(2);
    expect(waves[0].map((s) => s.stepNumber)).toEqual([1, 2]);
    expect(waves[1].map((s) => s.stepNumber)).toEqual([3]);

    let concurrentPeak = 0;
    let activeNow = 0;
    const executionOrder: number[] = [];

    const seedRun: MissionExecutionRun = {
      executionId: 'msn_parallel',
      correlationId: 'corr_parallel',
      objective: 'Research auth threats, design API architecture, then consolidate security design',
      understanding: 'Parallel wave followed by dependent security consolidation.',
      categories: ['Research', 'Engineering', 'Security'],
      coordinationStrategy: 'Run steps 1 & 2 in parallel, then step 3.',
      planMode: 'deterministic-decomposer',
      status: 'planned',
      concurrencyLimit: 2,
      replanCount: 0,
      maxReplanAttempts: 1,
      subtasks,
      communications: [],
      workingMemory: [],
      timeline: [],
      conflicts: [],
      resourceUsage: makeBaseBudget(),
      startedAt: new Date().toISOString(),
    };

    const result = await executeAutonomousMission({
      initialRun: seedRun,
      registry: baseRegistry,
      approvedUserMemories: [],
      dispatchAgent: async ({subtask, agentId}) => {
        activeNow += 1;
        concurrentPeak = Math.max(concurrentPeak, activeNow);
        await new Promise((r) => setTimeout(r, 35));
        executionOrder.push(subtask.stepNumber);
        activeNow -= 1;
        return {
          output: `Completed output for ${subtask.title} by ${agentId} covering research design consolidate security.`,
          modelUsed: 'gemini-helium',
          latencyMs: 35,
          tokensActual: 120,
        };
      },
      options: {
        retryBackoffBaseMs: 5,
        enableVerification: true,
      },
    });

    expect(result.status).toBe('completed');
    expect(concurrentPeak).toBe(2);
    expect(executionOrder[2]).toBe(3);
    expect(result.resourceUsage.totalCalls).toBe(3);
    expect(result.resourceUsage.actualTokens).toBe(360);
    expect(result.finalReport?.completedSubtasks).toHaveLength(3);
  });

  it('Module 10: rejects cyclic dependency graphs and cascade-blocks downstream subtasks on failure', async () => {
    const cyclic = [
      makeSubtask({stepNumber: 1, dependsOn: [2]}),
      makeSubtask({stepNumber: 2, dependsOn: [1]}),
    ];
    expect(validateDependencyGraph(cyclic).valid).toBe(false);

    const blockedGraph = propagateBlockedDependencies([
      makeSubtask({stepNumber: 1, status: 'failed', errorMessage: 'Upstream fatal auth error', dependsOn: []}),
      makeSubtask({stepNumber: 2, status: 'pending', dependsOn: [1]}),
    ]);
    expect(blockedGraph[1].status).toBe('blocked');
    expect(blockedGraph[1].errorMessage).toContain('Step #1');
  });

  it('Module 05 & 11: enforces authorized channels, redacts tokens, and blocks infinite loops', () => {
    const rawWithSecret = 'Please check AIzaSyDummySecretKeyValue1234567890abcd in Bearer abcdefghijk12345';
    const redacted = redactSensitiveTokens(rawWithSecret);
    expect(redacted).not.toContain('AIzaSyDummy');
    expect(redacted).toContain('[REDACTED_GEMINI_KEY]');
    expect(redacted).toContain('Bearer [REDACTED]');

    const fromSub = makeSubtask({stepNumber: 1, agentId: 'research', output: rawWithSecret});
    const toSub = makeSubtask({stepNumber: 2, agentId: 'developer', dependsOn: [1]});

    const handoff = createAgentHandoff({
      id: 'msg_1',
      executionId: 'msn_1',
      fromSubtask: fromSub,
      toSubtask: toSub,
      hopCount: 2,
      registry: baseRegistry,
    });
    expect(handoff.payload).toContain('[REDACTED_GEMINI_KEY]');

    expect(() =>
      createCollaborationMessage({
        id: 'msg_loop',
        executionId: 'msn_1',
        correlationId: 'corr_1',
        fromAgentId: 'research',
        toAgentId: 'developer',
        subtaskId: 'st_2',
        messageType: 'handoff',
        hopCount: 6,
        maxHops: 5,
        summary: 'Overflow hop',
        payload: 'Loop',
        registry: baseRegistry,
      }),
    ).toThrow(LoopGuardError);

    expect(() =>
      createCollaborationMessage({
        id: 'msg_unauth',
        executionId: 'msn_1',
        correlationId: 'corr_1',
        fromAgentId: 'research',
        toAgentId: 'nonexistent_agent',
        messageType: 'handoff',
        hopCount: 1,
        summary: 'Invalid target',
        payload: 'Blocked',
        registry: baseRegistry,
      }),
    ).toThrow(UnauthorizedAgentChannelError);
  });

  it('Module 06 & 12: isolates Mission Working Memory across distinct executionIds', () => {
    const store = new MissionWorkingMemoryStore();
    store.write({
      id: 'wm_a',
      executionId: 'msn_alpha',
      correlationId: 'c_a',
      authorAgentId: 'research',
      key: 'secret_alpha_note',
      value: 'Alpha mission proprietary finding',
    });
    store.write({
      id: 'wm_b',
      executionId: 'msn_beta',
      correlationId: 'c_b',
      authorAgentId: 'developer',
      key: 'beta_note',
      value: 'Beta mission architectural spec',
    });

    const subtaskBeta = makeSubtask({stepNumber: 1, agentId: 'writer'});
    const promptBeta = buildSharedTaskContext({
      executionId: 'msn_beta',
      objective: 'Write beta summary',
      subtask: subtaskBeta,
      allSubtasks: [subtaskBeta],
      workingMemory: [
        ...store.getEntries('msn_alpha'),
        ...store.getEntries('msn_beta'),
      ],
      approvedUserMemories: [],
    });

    expect(promptBeta).toContain('Beta mission architectural spec');
    expect(promptBeta).not.toContain('Alpha mission proprietary finding');
  });

  it('Module 14, 15, 16: detects conflicting outputs and triggers automatic replanning', async () => {
    const subtasks: MissionSubtask[] = [
      makeSubtask({stepNumber: 1, title: 'Developer Review', agentId: 'developer', dependsOn: []}),
      makeSubtask({stepNumber: 2, title: 'Security Audit', agentId: 'security', dependsOn: []}),
    ];

    const seedRun: MissionExecutionRun = {
      executionId: 'msn_conflict',
      correlationId: 'corr_conflict',
      objective: 'Review release security and readiness',
      understanding: 'Check release readiness across developer and security agents.',
      categories: ['Engineering', 'Security'],
      coordinationStrategy: 'Compare dev and security outputs.',
      planMode: 'deterministic-decomposer',
      status: 'planned',
      concurrencyLimit: 2,
      replanCount: 0,
      maxReplanAttempts: 1,
      subtasks,
      communications: [],
      workingMemory: [],
      timeline: [],
      conflicts: [],
      resourceUsage: makeBaseBudget(),
      startedAt: new Date().toISOString(),
    };

    const result = await executeAutonomousMission({
      initialRun: seedRun,
      registry: baseRegistry,
      approvedUserMemories: [],
      dispatchAgent: async ({subtask, agentId}) => {
        if (agentId === 'developer') {
          return {
            output: 'All features finished. This release is approved for production and safe to deploy.',
            modelUsed: 'gemini-helium',
            latencyMs: 12,
          };
        }
        if (agentId === 'security') {
          return {
            output: 'Critical vulnerability discovered in auth middleware. Do not deploy; block release immediately.',
            modelUsed: 'gemini-helium',
            latencyMs: 15,
          };
        }
        return {
          output: `Reconciled Step #${subtask.stepNumber}: release security readiness fixed and verified.`,
          modelUsed: 'gemini-helium',
          latencyMs: 14,
        };
      },
      options: {
        retryBackoffBaseMs: 1,
        enableVerification: true,
        enableAutoReplan: true,
      },
    });

    expect(detectOutputConflicts(result.subtasks).length).toBeGreaterThanOrEqual(1);
    expect(result.replanCount).toBe(1);
    expect(result.subtasks).toHaveLength(3);
    expect(result.subtasks[2].category).toBe('Verification & Replanning');
    expect(result.timeline.some((t) => t.type === 'plan_revised')).toBe(true);
  });

  it('Module 17 & 18: retries 429 failures, switches to fallback agent, and respects call budgets', async () => {
    const subtasks: MissionSubtask[] = [
      makeSubtask({
        stepNumber: 1,
        title: 'Build payment webhook',
        agentId: 'developer',
        fallbackAgentId: 'planner',
        maxRetries: 2,
      }),
    ];

    const attempts: string[] = [];
    const seedRun: MissionExecutionRun = {
      executionId: 'msn_retry',
      correlationId: 'corr_retry',
      objective: 'Build payment webhook handler',
      understanding: 'Single resilient step.',
      categories: ['Engineering'],
      coordinationStrategy: 'Retry + fallback agent on transient error.',
      planMode: 'deterministic-decomposer',
      status: 'planned',
      concurrencyLimit: 1,
      replanCount: 0,
      maxReplanAttempts: 0,
      subtasks,
      communications: [],
      workingMemory: [],
      timeline: [],
      conflicts: [],
      resourceUsage: makeBaseBudget(10, 50000),
      startedAt: new Date().toISOString(),
    };

    const result = await executeAutonomousMission({
      initialRun: seedRun,
      registry: baseRegistry,
      approvedUserMemories: [],
      dispatchAgent: async ({agentId}) => {
        attempts.push(agentId);
        if (attempts.length <= 2) {
          throw new Error('429 Too Many Requests: Rate limit exceeded');
        }
        return {
          output: 'Completed webhook handler with idempotency key validation.',
          modelUsed: 'gemini-3.5-flash-lite',
          latencyMs: 25,
        };
      },
      options: {
        retryBackoffBaseMs: 2,
        enableVerification: false,
      },
    });

    expect(result.status).toBe('completed');
    expect(attempts.slice(0, 2)).toEqual(['developer', 'developer']);
    expect(attempts[2]).not.toBe('developer');
    expect(result.subtasks[0].usedFallbackAgent).toBe(true);
    expect(result.subtasks[0].agentId).toBe(attempts[2]);
    expect(result.resourceUsage.rateLimitHits).toBe(2);
    expect(result.resourceUsage.failedCalls).toBe(2);
    expect(result.resourceUsage.successfulCalls).toBe(1);

    // Budget enforcement check
    const tightRun: MissionExecutionRun = {
      ...seedRun,
      executionId: 'msn_budget',
      concurrencyLimit: 1,
      subtasks: [
        makeSubtask({stepNumber: 1, maxRetries: 0}),
        makeSubtask({stepNumber: 2, maxRetries: 0}),
      ],
      resourceUsage: makeBaseBudget(1, 50000),
    };
    const budgetResult = await executeAutonomousMission({
      initialRun: tightRun,
      registry: baseRegistry,
      approvedUserMemories: [],
      dispatchAgent: async () => ({
        output: 'Step one done cleanly.',
        modelUsed: 'gemini-helium',
        latencyMs: 5,
      }),
      options: {retryBackoffBaseMs: 1, enableVerification: false},
    });
    expect(budgetResult.resourceUsage.budgetExceeded).toBe(true);
    expect(budgetResult.subtasks[1].status).toBe('failed');
    expect(budgetResult.subtasks[1].errorMessage).toContain('budget');
  });

  it('Module 19 & 20: pauses at approval gate, resumes cleanly on approval, and generates Final Mission Report', async () => {
    const plan = createMissionPlan({
      objective: 'Audit auth config, then deploy to production safely',
      executionId: 'msn_gate',
      registry: baseRegistry,
    });

    const gatedRun: MissionExecutionRun = {
      executionId: 'msn_gate',
      correlationId: 'corr_gate',
      objective: plan.objective,
      understanding: plan.understanding,
      categories: plan.categories,
      coordinationStrategy: plan.coordinationStrategy,
      planMode: plan.planMode,
      status: 'planned',
      concurrencyLimit: 1,
      replanCount: 0,
      maxReplanAttempts: 0,
      subtasks: plan.subtasks,
      communications: [],
      workingMemory: [],
      timeline: [],
      conflicts: [],
      resourceUsage: makeBaseBudget(),
      startedAt: new Date().toISOString(),
    };

    const paused = await executeAutonomousMission({
      initialRun: gatedRun,
      registry: baseRegistry,
      approvedUserMemories: [],
      dispatchAgent: async ({subtask}) => ({
        output: `Done: ${subtask.title}`,
        modelUsed: 'gemini-helium',
        latencyMs: 10,
      }),
      options: {enforceApprovalGates: true, retryBackoffBaseMs: 1},
    });

    expect(paused.status).toBe('awaiting_approval');
    const gatedStep = paused.subtasks.find((s) => s.status === 'awaiting_approval');
    expect(gatedStep).toBeDefined();

    // Rejection path test
    const rejected = propagateBlockedDependencies(
      rejectSubtaskGate(paused.subtasks, gatedStep!.id),
    );
    expect(rejected.find((s) => s.id === gatedStep!.id)?.status).toBe('cancelled');

    // Approval & resume path test
    const approvedSubtasks = approveSubtaskGate(paused.subtasks, gatedStep!.id);
    const resumed = await executeAutonomousMission({
      initialRun: {...paused, subtasks: approvedSubtasks},
      registry: baseRegistry,
      approvedUserMemories: [],
      dispatchAgent: async ({subtask}) => ({
        output: `Executed approved step ${subtask.title} deploy production audit auth config`,
        modelUsed: 'gemini-helium',
        latencyMs: 10,
      }),
      options: {enforceApprovalGates: true, retryBackoffBaseMs: 1},
    });

    expect(resumed.status).toBe('completed');
    expect(resumed.finalReport).toBeDefined();
    expect(resumed.finalReport?.markdownReport).toContain('Aryans.AgenTs — Final Mission Report');

    const manualReport = buildFinalMissionReport({
      executionId: 'msn_gate',
      correlationId: 'corr_gate',
      objective: plan.objective,
      status: 'completed',
      startedAt: resumed.startedAt,
      completedAt: new Date().toISOString(),
      subtasks: resumed.subtasks,
      registry: baseRegistry,
      conflicts: [],
      resourceUsage: resumed.resourceUsage,
      replanCount: 0,
      deliverables: 'Everything shipped.',
    });
    expect(manualReport.agentContributions.length).toBeGreaterThanOrEqual(1);
  });

  it('Zod Schemas & Next.js API Route Handlers validate bad payloads and degrade cleanly when GEMINI_API_KEY is unset', async () => {
    expect(ChatApiRequestSchema.safeParse({prompt: ''}).success).toBe(false);
    expect(RouteApiRequestSchema.safeParse({prompt: 'x'}).success).toBe(true);
    expect(BrainApiRequestSchema.safeParse({objective: ''}).success).toBe(false);
    expect(
      VerifyApiRequestSchema.safeParse({
        objective: 'Test',
        consolidatedOutput: 'Valid output text',
        subtaskSummaries: [],
      }).success,
    ).toBe(true);

    const originalKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      const healthRes = await healthGet();
      const healthJson = (await healthRes.json()) as {configured: boolean; tierMode: string};
      expect(healthRes.status).toBe(200);
      expect(healthJson.configured).toBe(false);
      expect(healthJson.tierMode).toBe('free-tier-first');

      const badBrainReq = new NextRequest('http://localhost:3000/api/nova/brain', {
        method: 'POST',
        body: JSON.stringify({objective: ''}),
      });
      const badBrainRes = await brainPost(badBrainReq);
      expect(badBrainRes.status).toBe(400);

      const goodBrainReq = new NextRequest('http://localhost:3000/api/nova/brain', {
        method: 'POST',
        body: JSON.stringify({objective: 'Research Redis caching and write TypeScript middleware'}),
      });
      const goodBrainRes = await brainPost(goodBrainReq);
      const brainJson = (await goodBrainRes.json()) as {steps: unknown[]; apiConfigured: boolean};
      expect(goodBrainRes.status).toBe(200);
      expect(brainJson.apiConfigured).toBe(false);
      expect(brainJson.steps.length).toBeGreaterThanOrEqual(2);

      const routeReq = new NextRequest('http://localhost:3000/api/nova/route', {
        method: 'POST',
        body: JSON.stringify({prompt: 'Audit my SQL injection vulnerabilities'}),
      });
      const routeRes = await routePost(routeReq);
      const routeJson = (await routeRes.json()) as {targetAgentId: string};
      expect(routeRes.status).toBe(200);
      expect(routeJson.targetAgentId).toBe('security');

      const verifyReq = new NextRequest('http://localhost:3000/api/nova/verify', {
        method: 'POST',
        body: JSON.stringify({
          objective: 'Build TypeScript API limiter',
          consolidatedOutput: 'Implemented TypeScript API limiter with sliding window checks.',
          subtaskSummaries: [
            {
              stepNumber: 1,
              title: 'Build limiter',
              agentId: 'developer',
              status: 'completed',
              outputExcerpt: 'Sliding window limiter implemented in TypeScript.',
            },
          ],
          conflicts: [],
        }),
      });
      const verifyRes = await verifyPost(verifyReq);
      const verifyJson = (await verifyRes.json()) as {status: string; verifierMode: string};
      expect(verifyRes.status).toBe(200);
      expect(verifyJson.verifierMode).toBe('deterministic-verifier');
      expect(verifyJson.status).toBe('passed');
    } finally {
      if (originalKey !== undefined) {
        process.env.GEMINI_API_KEY = originalKey;
      }
    }
  });
});
