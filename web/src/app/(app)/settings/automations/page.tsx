'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Plus, Trash2, Pencil, ListChecks, X } from 'lucide-react';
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

// ─── Tipos ────────────────────────────────────────────────

interface Condition { field: string; operator: string; value: string }
interface Action { type: string; params: Record<string, string> }
interface Rule {
  id: string;
  name: string;
  description?: string | null;
  folder: string | null;
  labels: string[];
  isActive: boolean;
  pipelineId: string | null;
  trigger: { type: string; params?: Record<string, string> };
  conditions: Condition[] | null;
  actions: Action[];
  executionCount: number;
  lastExecutedAt: string | null;
}
interface Status { id: string; name: string }
interface Pipeline { id: string; name: string; statuses: Status[] }
interface Member { userId: string; name: string }
interface Tag { id: string; name: string }
interface InboundHook { id: string; name: string }
interface RuleLog { id: string; status: string; error: string | null; executedActions: { type: string; result: string }[]; createdAt: string }

const TRIGGERS = [
  { value: 'LEAD_CREATED', label: 'Quando um lead é criado' },
  { value: 'LEAD_MOVED', label: 'Quando um lead muda de etapa' },
  { value: 'LEAD_WON', label: 'Quando um negócio é ganho' },
  { value: 'LEAD_ASSIGNED', label: 'Quando um lead recebe responsável' },
  { value: 'TAG_ADDED', label: 'Quando uma tag é adicionada' },
  { value: 'WEBHOOK_RECEIVED', label: 'Quando chega um webhook de entrada' },
];

const ACTIONS = [
  { value: 'MOVE_TO_STATUS', label: 'Mover para uma etapa' },
  { value: 'ASSIGN_TO', label: 'Atribuir a uma pessoa' },
  { value: 'ADD_TAG', label: 'Adicionar tag' },
  { value: 'REMOVE_TAG', label: 'Remover tag' },
  { value: 'SET_FIELD', label: 'Mudar um campo do lead' },
  { value: 'SEND_NOTIFICATION', label: 'Enviar notificação' },
];

const OPERATORS = [
  { value: 'EQUALS', label: 'é igual a' },
  { value: 'NOT_EQUALS', label: 'é diferente de' },
  { value: 'CONTAINS', label: 'contém' },
];

const CONDITION_FIELDS = [
  { value: 'title', label: 'Nome do lead' },
  { value: 'priority', label: 'Prioridade (LOW, MEDIUM, HIGH, URGENT)' },
  { value: 'temperature', label: 'Temperatura (COLD, WARM, HOT)' },
  { value: 'event.event', label: 'Evento recebido no webhook (ex: PURCHASE_APPROVED)' },
];

const SET_FIELDS = [
  { value: 'priority', label: 'Prioridade (LOW, MEDIUM, HIGH, URGENT)' },
  { value: 'temperature', label: 'Temperatura (COLD, WARM, HOT)' },
  { value: 'estimatedValue', label: 'Valor estimado (número)' },
  { value: 'title', label: 'Nome do lead' },
];

const selectCls = 'h-9 w-full rounded-md border bg-background px-3 text-sm';

const emptyRule = () => ({
  name: '',
  folder: '',
  labelsText: '',
  triggerType: 'LEAD_CREATED',
  triggerParams: {} as Record<string, string>,
  pipelineId: '',
  conditions: [] as Condition[],
  actions: [{ type: 'ADD_TAG', params: {} }] as Action[],
});

export default function AutomationsPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [hooks, setHooks] = useState<InboundHook[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterLabel, setFilterLabel] = useState('');
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyRule());

  const [logsFor, setLogsFor] = useState<Rule | null>(null);
  const [logs, setLogs] = useState<RuleLog[]>([]);

  const load = useCallback(async () => {
    try {
      const [r, p, m, t, h] = await Promise.allSettled([
        api.get('/automations'),
        api.get('/pipelines'),
        api.get('/members'),
        api.get('/tags'),
        api.get('/inbound-webhooks'),
      ]);
      if (r.status === 'fulfilled') setRules(r.value.data.data);
      if (p.status === 'fulfilled') setPipelines(p.value.data.data);
      if (m.status === 'fulfilled') setMembers(m.value.data.data);
      if (t.status === 'fulfilled') setTags(t.value.data.data);
      if (h.status === 'fulfilled') setHooks(h.value.data.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const allStatuses = useMemo(
    () => pipelines.flatMap((p) => p.statuses.map((s) => ({ id: s.id, name: `${p.name} › ${s.name}` }))),
    [pipelines],
  );
  const allLabels = useMemo(() => Array.from(new Set(rules.flatMap((r) => r.labels ?? []))).sort(), [rules]);
  const folders = useMemo(() => Array.from(new Set(rules.map((r) => r.folder).filter(Boolean) as string[])).sort(), [rules]);

  const visible = rules.filter((r) => !filterLabel || (r.labels ?? []).includes(filterLabel));
  const grouped = useMemo(() => {
    const map = new Map<string, Rule[]>();
    for (const r of visible) {
      const key = r.folder || 'Sem pasta';
      map.set(key, [...(map.get(key) ?? []), r]);
    }
    return Array.from(map.entries());
  }, [visible]);

  // ─── Formulário ────────────────────────────────────────

  const openNew = () => {
    setEditingId(null);
    setForm(emptyRule());
    setOpen(true);
  };

  const openEdit = (r: Rule) => {
    setEditingId(r.id);
    setForm({
      name: r.name,
      folder: r.folder ?? '',
      labelsText: (r.labels ?? []).join(', '),
      triggerType: r.trigger.type,
      triggerParams: (r.trigger.params ?? {}) as Record<string, string>,
      pipelineId: r.pipelineId ?? '',
      conditions: (r.conditions ?? []).map((c) => ({ ...c, value: String(c.value ?? '') })),
      actions: r.actions.map((a) => ({ type: a.type, params: { ...(a.params as Record<string, string>) } })),
    });
    setOpen(true);
  };

  const setAction = (i: number, patch: Partial<Action>) =>
    setForm((f) => ({ ...f, actions: f.actions.map((a, idx) => (idx === i ? { ...a, ...patch } : a)) }));
  const setActionParam = (i: number, key: string, value: string) =>
    setForm((f) => ({
      ...f,
      actions: f.actions.map((a, idx) => (idx === i ? { ...a, params: { ...a.params, [key]: value } } : a)),
    }));
  const setCondition = (i: number, patch: Partial<Condition>) =>
    setForm((f) => ({ ...f, conditions: f.conditions.map((c, idx) => (idx === i ? { ...c, ...patch } : c)) }));

  const save = async () => {
    if (!form.name.trim()) return toast.error('Dê um nome para a automação');
    if (form.actions.length === 0) return toast.error('Adicione pelo menos uma ação');

    const triggerParams: Record<string, string> = {};
    for (const [k, v] of Object.entries(form.triggerParams)) if (v) triggerParams[k] = v;

    const payload = {
      name: form.name.trim(),
      folder: form.folder.trim(),
      labels: form.labelsText.split(',').map((t) => t.trim()).filter(Boolean),
      ...(form.pipelineId ? { pipelineId: form.pipelineId } : {}),
      trigger: { type: form.triggerType, params: triggerParams },
      conditions: form.conditions.filter((c) => c.field && c.value !== '').map((c) => ({ ...c })),
      actions: form.actions.map((a) => ({ type: a.type, params: a.params })),
    };
    try {
      if (editingId) await api.patch(`/automations/${editingId}`, payload);
      else await api.post('/automations', payload);
      toast.success('Automação salva');
      setOpen(false);
      load();
    } catch {
      toast.error('Não consegui salvar. Confira se todos os campos das ações estão preenchidos.');
    }
  };

  const toggle = async (r: Rule) => {
    try {
      await api.patch(`/automations/${r.id}`, { isActive: !r.isActive });
      load();
    } catch {
      toast.error('Erro ao atualizar');
    }
  };

  const remove = async (r: Rule) => {
    if (!confirm(`Excluir a automação "${r.name}"?`)) return;
    try {
      await api.delete(`/automations/${r.id}`);
      load();
    } catch {
      toast.error('Erro ao excluir');
    }
  };

  const openLogs = async (r: Rule) => {
    setLogsFor(r);
    setLogs([]);
    try {
      const res = await api.get(`/automations/${r.id}/logs`);
      setLogs(res.data.data);
    } catch {
      toast.error('Erro ao carregar o histórico');
    }
  };

  const describeAction = (a: Action) => ACTIONS.find((x) => x.value === a.type)?.label ?? a.type;

  if (loading) return <Skeleton className="h-40 w-full" />;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-semibold">Automações</h2>
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4 mr-1" />
          Nova automação
        </Button>
      </div>
      <p className="text-sm text-muted-foreground mb-3">
        Cada automação faz uma coisa só: &quot;quando acontecer X, faça Y&quot;. Agrupe em pastas e use etiquetas
        (produto, assunto, o que quiser) para achar tudo rápido. Não há limite de automações.
      </p>

      {allLabels.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Filtrar por etiqueta:</span>
          <Badge variant={filterLabel ? 'outline' : 'secondary'} className="cursor-pointer" onClick={() => setFilterLabel('')}>
            Todas
          </Badge>
          {allLabels.map((l) => (
            <Badge key={l} variant={filterLabel === l ? 'secondary' : 'outline'} className="cursor-pointer" onClick={() => setFilterLabel(l)}>
              {l}
            </Badge>
          ))}
        </div>
      )}

      <div className="space-y-6">
        {grouped.map(([folder, list]) => (
          <section key={folder}>
            <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
              {folder} <span className="font-normal">({list.length})</span>
            </h3>
            <div className="space-y-2">
              {list.map((r) => (
                <div key={r.id} className="rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{r.name}</span>
                        {!r.isActive && <Badge variant="outline">Desligada</Badge>}
                        {(r.labels ?? []).map((l) => (
                          <Badge key={l} variant="secondary">{l}</Badge>
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {TRIGGERS.find((t) => t.value === r.trigger.type)?.label ?? r.trigger.type}
                        {r.trigger.params?.webhookId
                          ? ` (${hooks.find((h) => h.id === r.trigger.params?.webhookId)?.name ?? 'webhook'})`
                          : ''}
                        {' → '}
                        {r.actions.map(describeAction).join(' → ')}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Rodou {r.executionCount}x
                        {r.lastExecutedAt ? ` · última: ${new Date(r.lastExecutedAt).toLocaleString('pt-BR')}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button variant="outline" size="sm" onClick={() => openLogs(r)}>
                        <ListChecks className="h-4 w-4 mr-1" />
                        Histórico
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => toggle(r)}>
                        {r.isActive ? 'Desligar' : 'Ligar'}
                      </Button>
                      <Button variant="ghost" size="icon-xs" onClick={() => openEdit(r)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon-xs" onClick={() => remove(r)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
        {rules.length === 0 && (
          <div className="rounded-lg border px-4 py-8 text-center text-sm text-muted-foreground">
            Nenhuma automação ainda. Clique em &quot;Nova automação&quot;.
          </div>
        )}
      </div>

      {/* Criar / editar */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Editar automação' : 'Nova automação'}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <div className="space-y-1">
              <Label>Nome</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex: Compra aprovada → tag VSV" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Pasta</Label>
                <Input list="folders-list" value={form.folder} onChange={(e) => setForm({ ...form, folder: e.target.value })} placeholder="Ex: LIV, Vendas..." />
                <datalist id="folders-list">
                  {folders.map((f) => <option key={f} value={f} />)}
                </datalist>
              </div>
              <div className="space-y-1">
                <Label>Etiquetas (separe por vírgula)</Label>
                <Input value={form.labelsText} onChange={(e) => setForm({ ...form, labelsText: e.target.value })} placeholder="Ex: LIV, pós-venda" />
              </div>
            </div>

            <div className="space-y-2 rounded-md border p-3">
              <Label>Quando</Label>
              <select
                className={selectCls}
                value={form.triggerType}
                onChange={(e) => setForm({ ...form, triggerType: e.target.value, triggerParams: {} })}
              >
                {TRIGGERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>

              {form.triggerType === 'LEAD_MOVED' && (
                <select className={selectCls} value={form.triggerParams.toStatusId ?? ''} onChange={(e) => setForm({ ...form, triggerParams: { toStatusId: e.target.value } })}>
                  <option value="">Para qualquer etapa</option>
                  {allStatuses.map((s) => <option key={s.id} value={s.id}>Para: {s.name}</option>)}
                </select>
              )}
              {form.triggerType === 'TAG_ADDED' && (
                <select className={selectCls} value={form.triggerParams.tagName ?? ''} onChange={(e) => setForm({ ...form, triggerParams: { tagName: e.target.value } })}>
                  <option value="">Qualquer tag</option>
                  {tags.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
                </select>
              )}
              {form.triggerType === 'WEBHOOK_RECEIVED' && (
                <>
                  <select className={selectCls} value={form.triggerParams.webhookId ?? ''} onChange={(e) => setForm({ ...form, triggerParams: { ...form.triggerParams, webhookId: e.target.value } })}>
                    <option value="">De qualquer webhook</option>
                    {hooks.map((h) => <option key={h.id} value={h.id}>Só do webhook: {h.name}</option>)}
                  </select>
                  <Input
                    value={form.triggerParams.event ?? ''}
                    onChange={(e) => setForm({ ...form, triggerParams: { ...form.triggerParams, event: e.target.value } })}
                    placeholder="Evento exato, ex: PURCHASE_APPROVED (deixe vazio para qualquer)"
                  />
                </>
              )}

              <div className="space-y-1 pt-1">
                <Label className="text-xs text-muted-foreground">Só neste funil (opcional)</Label>
                <select className={selectCls} value={form.pipelineId} onChange={(e) => setForm({ ...form, pipelineId: e.target.value })}>
                  <option value="">Todos os funis</option>
                  {pipelines.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </div>

            <div className="space-y-2 rounded-md border p-3">
              <div className="flex items-center justify-between">
                <Label>Somente se (opcional)</Label>
                <Button variant="ghost" size="sm" onClick={() => setForm({ ...form, conditions: [...form.conditions, { field: 'title', operator: 'EQUALS', value: '' }] })}>
                  <Plus className="h-3.5 w-3.5 mr-1" />Condição
                </Button>
              </div>
              {form.conditions.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <select className={selectCls} value={c.field} onChange={(e) => setCondition(i, { field: e.target.value })}>
                    {CONDITION_FIELDS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </select>
                  <select className={selectCls} value={c.operator} onChange={(e) => setCondition(i, { operator: e.target.value })}>
                    {OPERATORS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  <Input value={c.value} onChange={(e) => setCondition(i, { value: e.target.value })} placeholder="valor" />
                  <Button variant="ghost" size="icon-xs" onClick={() => setForm({ ...form, conditions: form.conditions.filter((_, idx) => idx !== i) })}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-md border p-3">
              <div className="flex items-center justify-between">
                <Label>Então faça</Label>
                <Button variant="ghost" size="sm" onClick={() => setForm({ ...form, actions: [...form.actions, { type: 'ADD_TAG', params: {} }] })}>
                  <Plus className="h-3.5 w-3.5 mr-1" />Ação
                </Button>
              </div>
              {form.actions.map((a, i) => (
                <div key={i} className="space-y-2 rounded-md bg-muted/30 p-2">
                  <div className="flex items-center gap-2">
                    <select className={selectCls} value={a.type} onChange={(e) => setAction(i, { type: e.target.value, params: {} })}>
                      {ACTIONS.map((x) => <option key={x.value} value={x.value}>{i + 1}. {x.label}</option>)}
                    </select>
                    <Button variant="ghost" size="icon-xs" onClick={() => setForm({ ...form, actions: form.actions.filter((_, idx) => idx !== i) })}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  {a.type === 'MOVE_TO_STATUS' && (
                    <select className={selectCls} value={a.params.statusId ?? ''} onChange={(e) => setActionParam(i, 'statusId', e.target.value)}>
                      <option value="">Escolha a etapa</option>
                      {allStatuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  )}
                  {a.type === 'ASSIGN_TO' && (
                    <select className={selectCls} value={a.params.assigneeId ?? ''} onChange={(e) => setActionParam(i, 'assigneeId', e.target.value)}>
                      <option value="">Escolha a pessoa</option>
                      {members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
                    </select>
                  )}
                  {(a.type === 'ADD_TAG' || a.type === 'REMOVE_TAG') && (
                    <>
                      <Input
                        list="tags-list"
                        value={a.params.tagName ?? ''}
                        onChange={(e) => setActionParam(i, 'tagName', e.target.value)}
                        placeholder="Nome da tag (se não existir, será criada)"
                      />
                      <datalist id="tags-list">
                        {tags.map((t) => <option key={t.id} value={t.name} />)}
                      </datalist>
                    </>
                  )}
                  {a.type === 'SET_FIELD' && (
                    <div className="flex gap-2">
                      <select className={selectCls} value={a.params.field ?? ''} onChange={(e) => setActionParam(i, 'field', e.target.value)}>
                        <option value="">Campo</option>
                        {SET_FIELDS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                      </select>
                      <Input value={a.params.value ?? ''} onChange={(e) => setActionParam(i, 'value', e.target.value)} placeholder="Novo valor" />
                    </div>
                  )}
                  {a.type === 'SEND_NOTIFICATION' && (
                    <>
                      <select className={selectCls} value={a.params.userId ?? ''} onChange={(e) => setActionParam(i, 'userId', e.target.value)}>
                        <option value="">Para o responsável do lead</option>
                        {members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
                      </select>
                      <Input value={a.params.message ?? ''} onChange={(e) => setActionParam(i, 'message', e.target.value)} placeholder="Mensagem" />
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button onClick={save}>{editingId ? 'Salvar' : 'Criar automação'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Histórico */}
      <Dialog open={!!logsFor} onOpenChange={(o) => !o && setLogsFor(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Histórico: {logsFor?.name}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[60vh] space-y-2 overflow-y-auto">
            {logs.map((l) => (
              <div key={l.id} className="rounded-md border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <Badge variant={l.status === 'SUCCESS' ? 'secondary' : 'outline'}>
                    {l.status === 'SUCCESS' ? 'Deu certo' : 'Falhou'}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{new Date(l.createdAt).toLocaleString('pt-BR')}</span>
                </div>
                {l.error && <p className="mt-1 text-destructive">{l.error}</p>}
                <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">
                  {(l.executedActions ?? []).map((a, i) => <li key={i}>{a.result}</li>)}
                </ul>
              </div>
            ))}
            {logs.length === 0 && <p className="text-sm text-muted-foreground">Esta automação ainda não rodou.</p>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
