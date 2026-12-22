import {NextResponse} from 'next/server';
import {NOVA_VERSION} from '@/lib/nova/agents';
import {
  getActivePrimaryModel,
  getFreeModelChain,
  getModelHealthSnapshots,
  isGeminiKeyConfigured,
} from '@/lib/server/gemini';

export async function GET() {
  return NextResponse.json({
    configured: isGeminiKeyConfigured(),
    model: getActivePrimaryModel(),
    fallbackChain: getFreeModelChain('chat'),
    modelHealth: getModelHealthSnapshots(),
    paidModelsBlocked: true,
    version: NOVA_VERSION,
    executionMode: 'on-demand-server',
    tierMode: 'free-tier-first',
    checkedAt: new Date().toISOString(),
  });
}
