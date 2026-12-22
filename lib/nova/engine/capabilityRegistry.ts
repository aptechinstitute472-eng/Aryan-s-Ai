import type {
  AgentConfigState,
  AgentDefinition,
  AgentId,
  AgentRuntimeState,
} from '../types';

/* ---------- MODULE 01: AGENT CAPABILITY REGISTRY ---------- */

export type AgentAvailability = 'available' | 'busy' | 'error' | 'disabled';

export interface AgentCapabilityRecord {
  agentId: AgentId;
  unitCode: string;
  name: string;
  shortName: string;
  specialty: string;
  capabilities: string[];
  supportedTasks: string[];
  limitations: string[];
  outputContract: string;
  enabled: boolean;
  availability: AgentAvailability;
  maxConcurrentSubtasks: number;
  requiresApprovalForSensitiveActions: boolean;
  isCustom: boolean;
}

const DEFAULT_LIMITATIONS: Record<string, string[]> = {
  research: ['No live web scraping without external search grounding key'],
  developer: ['Cannot directly run shell commands or deploy outside API scope'],
  designer: ['Outputs responsive UI blueprints/specs rather than binary Figma files'],
  analyst: ['Operates on provided or structured metrics without external warehouse access'],
  writer: ['Produces drafts and copy requiring user review before external publishing'],
  planner: ['Generates roadmaps locally; does not sync external calendar webhooks'],
  automation: ['Designs workflows and runbooks; external webhooks require approval'],
  security: ['Static/design audit only; does not perform active network penetration testing'],
  knowledge: ['Stores notes in local workspace repository without external vector cloud'],
  manager: ['Coordinates agent steps and synthesis on user-triggered execution'],
};

export function buildCapabilityRegistry(
  allAgents: AgentDefinition[],
  agentConfigs?: Record<string, AgentConfigState>,
  agentStatuses?: Record<string, AgentRuntimeState>,
): AgentCapabilityRecord[] {
  return allAgents.map((agent, index) => {
    const cfg = agentConfigs?.[agent.id];
    const runtime = agentStatuses?.[agent.id];
    const enabled = cfg?.enabled ?? true;

    let availability: AgentAvailability = 'available';
    if (!enabled) {
      availability = 'disabled';
    } else if (runtime?.status === 'Error') {
      availability = 'error';
    } else if (runtime?.status === 'Active') {
      availability = 'busy';
    }

    const supportedTasks = Array.from(
      new Set([
        agent.specialty,
        ...agent.capabilities,
        ...agent.routingSignals,
      ]),
    );

    const limitations = DEFAULT_LIMITATIONS[agent.id] ?? [
      agent.requiresApiConfig
        ? 'Live reasoning requires configured GEMINI_API_KEY; free local fallback remains active.'
        : 'Runs within local workspace constraints.',
    ];

    return {
      agentId: agent.id,
      unitCode: agent.unitCode ?? `UNIT-${String(index + 1).padStart(2, '0')}`,
      name: agent.name,
      shortName: agent.shortName,
      specialty: agent.specialty,
      capabilities: agent.capabilities,
      supportedTasks,
      limitations,
      outputContract: agent.outputContract,
      enabled,
      availability,
      maxConcurrentSubtasks: agent.id === 'manager' ? 3 : 2,
      requiresApprovalForSensitiveActions: true,
      isCustom: Boolean(agent.isCustom),
    };
  });
}

export function getCapabilityRecord(
  registry: AgentCapabilityRecord[],
  agentId: AgentId,
): AgentCapabilityRecord | undefined {
  return registry.find((r) => r.agentId === agentId);
}
