'use client';

import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Copy, ListChecks } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import api from '@/lib/api';

interface InboundWebhook {
  id: string;
  name: string;
  provider: string;
  token: string;
  pipelineId: string;
  tags: string[];
  isActive: boolean;
  receivedCount: number;
  lastReceivedAt: string | null;
}

interface HookLog {
  id: string;
  event: string | null;
  status: string;
  result: string | null;
  error: string | null;
  payload: unknown;
  createdAt: string;
}

interface Pipeline {
  id: string;
  name: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
const PROVIDERS = [
  { value: 'EDUZZ', label: 'Eduzz' },
  { value: 'HOTMART', label: 'Hotmart' },
  { value: 'KIWIFY', label: 'Kiwify' },
  { value: 'FORM', label: 'Formulário / pesquisa' },
  { value: 'GENERIC', label: 'Outra plataforma' },
];

const statusLabel: Record<string, string> = {
  SUCCESS: 'Lead criado/atualizado',
  IGNORED: 'Ignorado (sem dados de contato)',
  FAILED: 'Erro',
  RECEIVED: 'Recebido',
};

export default function InboundWebhooksPage() {
  const [hooks, setHooks] = useState<InboundWebhook[]>([]);
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('');
  const [provider, setProvider] = useState('EDUZZ');
  const [pipelineId, setPipelineId] = useState('');
  const [tagsText, setTagsText] = useState('');

  const [logsFor, setLogsFor] = useState<InboundWebhook | null>(null);
  const [logs, setLogs] = useState<HookLog[]>([]);

  const load = useCallback(async () => {
    try {
      const [h, p] = await Promise.all([api.get('/inbound-webhooks'), api.get('/pipelines')]);
      setHooks(h.data.data);
      setPipelines(p.data.data);
      if (p.data.data?.[0]) setPipelineId((cur) => cur || p.data.data[0].id);
    } catch {
      toast.error('Erro ao carregar webhooks');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const urlOf = (h: InboundWebhook) => `${API_URL}/hooks/${h.token}`;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Endereço copiado');
    } catch {
      toast.error('Não consegui copiar. Selecione o texto e copie manualmente.');
    }
  };

  const handleCreate = async () => {
    if (!name.trim() || !pipelineId) return;
    try {
      await api.post('/inbound-webhooks', {
        name: name.trim(),
        provider,
        pipelineId,
        tags: tagsText.split(',').map((t) => t.trim()).filter(Boolean),
      });
      toast.success('Webhook criado');
      setDialogOpen(false);
      setName('');
      setTagsText('');
      load();
    } catch {
      toast.error('Erro ao criar webhook');
    }
  };

  const toggle = async (h: InboundWebhook) => {
    try {
      await api.patch(`/inbound-webhooks/${h.id}`, { isActive: !h.isActive });
      load();
    } catch {
      toast.error('Erro ao atualizar');
    }
  };

  const remove = async (h: InboundWebhook) => {
    if (!confirm(`Excluir o webhook "${h.name}"? O endereço dele para de funcionar.`)) return;
    try {
      await api.delete(`/inbound-webhooks/${h.id}`);
      toast.success('Webhook excluído');
      load();
    } catch {
      toast.error('Erro ao excluir');
    }
  };

  const openLogs = async (h: InboundWebhook) => {
    setLogsFor(h);
    setLogs([]);
    try {
      const res = await api.get(`/inbound-webhooks/${h.id}/logs`);
      setLogs(res.data.data);
    } catch {
      toast.error('Erro ao carregar o histórico');
    }
  };

  if (loading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-semibold">Webhooks de entrada</h2>
        <Button size="sm" onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Novo webhook
        </Button>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Cada webhook é um endereço que você cola na Eduzz, na Hotmart ou em outra plataforma.
        Quando algo acontece lá (uma compra, um formulário), a plataforma avisa este endereço e o CRM
        cria ou atualiza o lead sozinho. Depois, as automações podem agir em cima disso.
      </p>

      <div className="space-y-3">
        {hooks.map((h) => (
          <div key={h.id} className="rounded-lg border p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{h.name}</span>
                  <Badge variant="secondary">{PROVIDERS.find((p) => p.value === h.provider)?.label ?? h.provider}</Badge>
                  {!h.isActive && <Badge variant="outline">Pausado</Badge>}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Funil: {pipelines.find((p) => p.id === h.pipelineId)?.name ?? '-'} · Recebidos: {h.receivedCount}
                  {h.lastReceivedAt ? ` · Último: ${new Date(h.lastReceivedAt).toLocaleString('pt-BR')}` : ''}
                </p>
                {h.tags.length > 0 && (
                  <p className="text-xs text-muted-foreground">Tags aplicadas: {h.tags.join(', ')}</p>
                )}
              </div>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" onClick={() => openLogs(h)}>
                  <ListChecks className="h-4 w-4 mr-1" />
                  O que chegou
                </Button>
                <Button variant="outline" size="sm" onClick={() => toggle(h)}>
                  {h.isActive ? 'Pausar' : 'Ativar'}
                </Button>
                <Button variant="ghost" size="icon-xs" onClick={() => remove(h)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Input readOnly value={urlOf(h)} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
              <Button variant="outline" size="sm" onClick={() => copy(urlOf(h))}>
                <Copy className="h-4 w-4 mr-1" />
                Copiar
              </Button>
            </div>
          </div>
        ))}
        {hooks.length === 0 && (
          <div className="rounded-lg border px-4 py-8 text-center text-sm text-muted-foreground">
            Nenhum webhook criado ainda.
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo webhook de entrada</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Nome</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Eduzz - compras LIV" />
            </div>
            <div className="space-y-1">
              <Label>De onde vem</Label>
              <select
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
              >
                {PROVIDERS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Funil onde o lead entra</Label>
              <select
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                value={pipelineId}
                onChange={(e) => setPipelineId(e.target.value)}
              >
                {pipelines.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Tags para todo lead que chegar (separe por vírgula)</Label>
              <Input value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="Ex: Respondeu pesquisa VSV" />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleCreate} disabled={!name.trim() || !pipelineId}>Criar webhook</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!logsFor} onOpenChange={(o) => !o && setLogsFor(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>O que chegou em "{logsFor?.name}"</DialogTitle>
          </DialogHeader>
          <div className="max-h-[60vh] space-y-2 overflow-y-auto">
            {logs.map((l) => (
              <details key={l.id} className="rounded-md border p-3 text-sm">
                <summary className="cursor-pointer">
                  <span className="font-medium">{statusLabel[l.status] ?? l.status}</span>
                  {l.event ? ` · evento: ${l.event}` : ''}
                  <span className="text-muted-foreground"> · {new Date(l.createdAt).toLocaleString('pt-BR')}</span>
                </summary>
                {(l.result || l.error) && <p className="mt-2">{l.error ?? l.result}</p>}
                <pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-2 text-xs">
                  {JSON.stringify(l.payload, null, 2)}
                </pre>
              </details>
            ))}
            {logs.length === 0 && <p className="text-sm text-muted-foreground">Nada chegou ainda.</p>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
