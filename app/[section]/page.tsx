import {notFound} from 'next/navigation';
import {NovaApp} from '@/components/nova/NovaApp';
import type {NavSection} from '@/lib/nova/types';

const SECTIONS: NavSection[] = [
  'services',
  'mission',
  'brain',
  'chat',
  'agents',
  'tasks',
  'automation',
  'knowledge',
  'memory',
  'history',
  'monitoring',
  'settings',
];

export function generateStaticParams() {
  return SECTIONS.map((section) => ({section}));
}

export default async function SectionPage({
  params,
}: {
  params: Promise<{section: string}>;
}) {
  const {section} = await params;
  if (!SECTIONS.includes(section as NavSection)) notFound();
  return <NovaApp initialNav={section as NavSection} />;
}
