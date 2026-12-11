'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2,
  KeyRound,
  DatabaseBackup,
  Kanban,
  Tags,
  Globe,
  Package,
  ThumbsDown,
  Users,
  Webhook,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const settingsNav = [
  { href: '/settings/organization', label: 'Organização', icon: Building2 },
  { href: '/settings/pipelines', label: 'Funis', icon: Kanban },
  { href: '/settings/tags', label: 'Etiquetas (tags)', icon: Tags },
  { href: '/settings/products', label: 'Produtos', icon: Package },
  { href: '/settings/loss-reasons', label: 'Motivos de perda', icon: ThumbsDown },
  { href: '/settings/lead-sources', label: 'Fontes de Origem', icon: Globe },
  { href: '/settings/automations', label: 'Automações', icon: Zap },
  { href: '/settings/webhooks', label: 'Webhooks de entrada', icon: Webhook },
  { href: '/settings/team', label: 'Equipe', icon: Users },
  { href: '/settings/api-keys', label: 'Chaves de API', icon: KeyRound },
  { href: '/settings/backup', label: 'Backup', icon: DatabaseBackup },
];

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-full gap-8">
      <aside className="w-56 shrink-0">
        <h1 className="mb-4 text-lg font-semibold">Configurações</h1>
        <nav className="flex flex-col gap-0.5">
          {settingsNav.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground',
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
