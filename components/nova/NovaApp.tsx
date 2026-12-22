'use client';

import React from 'react';
import {motion} from 'motion/react';
import {AgentsView} from './AgentsView';
import {AutomationView} from './AutomationView';
import {BrainDashboardView} from './BrainDashboardView';
import {ChatView} from './ChatView';
import {DashboardView} from './DashboardView';
import {HistoryView} from './HistoryView';
import {KnowledgeView} from './KnowledgeView';
import {MemoryCenterView} from './MemoryCenterView';
import {MissionControlView} from './MissionControlView';
import {MonitoringView} from './MonitoringView';
import {NovaShell} from './NovaShell';
import {
  NovaWorkspaceProvider,
  useNovaWorkspace,
} from './NovaWorkspaceContext';
import {ServicesView} from './ServicesView';
import {SettingsView} from './SettingsView';
import {TasksView} from './TasksView';
import type {NavSection} from '@/lib/nova/types';

function NovaViewportRouter() {
  const {activeNav, hydrated} = useNovaWorkspace();

  if (!hydrated) {
    return (
      <div className="min-h-[60dvh] flex items-center justify-center">
        <div className="text-xs font-mono text-[#64748B]">
          Loading Aryans.AgenTs Core...
        </div>
      </div>
    );
  }

  const renderSection = () => {
    switch (activeNav) {
      case 'dashboard':
        return <DashboardView />;
      case 'services':
        return <ServicesView />;
      case 'mission':
        return <MissionControlView />;
      case 'brain':
        return <BrainDashboardView />;
      case 'chat':
        return <ChatView />;
      case 'agents':
        return <AgentsView />;
      case 'tasks':
        return <TasksView />;
      case 'automation':
        return <AutomationView />;
      case 'knowledge':
        return <KnowledgeView />;
      case 'memory':
        return <MemoryCenterView />;
      case 'history':
        return <HistoryView />;
      case 'monitoring':
        return <MonitoringView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <motion.div
      key={activeNav}
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.16, ease: [0.16, 1, 0.3, 1]}}
    >
      {renderSection()}
    </motion.div>
  );
}

export function NovaApp({initialNav = 'dashboard'}: {initialNav?: NavSection}) {
  return (
    <NovaWorkspaceProvider initialNav={initialNav}>
      <NovaShell>
        <NovaViewportRouter />
      </NovaShell>
    </NovaWorkspaceProvider>
  );
}
