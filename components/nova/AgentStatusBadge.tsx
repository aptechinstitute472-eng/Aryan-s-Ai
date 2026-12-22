'use client';

import React from 'react';
import {AlertTriangle, CirclePause, Loader2, Radio} from 'lucide-react';
import type {AgentRuntimeStatus} from '@/lib/nova/types';

interface AgentStatusBadgeProps {
  status: AgentRuntimeStatus;
  paused?: boolean;
  compact?: boolean;
}

export function AgentStatusBadge({
  status,
  paused = false,
  compact = false,
}: AgentStatusBadgeProps) {
  if (status === 'Active') {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4ADE80] whitespace-nowrap"
        title="Agent is currently executing a live request"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
        <span>Active</span>
      </span>
    );
  }

  if (status === 'Error') {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F87171] whitespace-nowrap"
        title="Most recent execution for this agent encountered an error"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>Error</span>
      </span>
    );
  }

  if (paused) {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] whitespace-nowrap"
        title="Agent is idle and paused"
      >
        <CirclePause className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? 'Idle' : 'Idle · Paused'}</span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] whitespace-nowrap"
      title="Agent is idle and ready for on-demand dispatch"
    >
      <Radio className="h-3.5 w-3.5 shrink-0 text-nova-accent-text" />
      <span>Idle</span>
    </span>
  );
}
