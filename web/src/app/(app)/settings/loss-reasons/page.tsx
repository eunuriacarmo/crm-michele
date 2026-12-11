'use client';

import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import api from '@/lib/api';

interface Motivo {
  id: string;
  name: string;
  requiresNote: boolean;
}

export default function MotivosDePerdaPage() {
  const [itens, setItens] = useState<Motivo[]>([]);
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<Motivo | null>(null);
  const [nome, setNome] = useState('');
  const [obrigatorio, setObrigatorio] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const r = await api.get('/loss-reasons');
      setItens(r.data.data);
    } catch {
      toast.error('Erro ao carregar os motivos de perda');
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const novo = () => {
    setEditando(null);
    setNome('');
    setObrigatorio(false);
    setAberto(true);
  };

  const editar = (m: Motivo) => {
    setEditando(m);
    setNome(m.name);
    setObrigatorio(m.requiresNote);
    setAberto(true);
  };

  const salvar = async () => {
    if (!nome.trim()) return;
    const corpo = { name: nome.trim(), requiresNote: obrigatorio };
    try {
      if (editando) await api.patch(`/loss-reasons/${editando.id}`, corpo);
      else await api.post('/loss-reasons', corpo);
      toast.success('Motivo salvo');
      setAberto(false);
      carregar();
    } catch {
      toast.error('Erro ao salvar (o nome já existe?)');
    }
  };

  const excluir = async (m: Motivo) => {
    if (!confirm(`Excluir o motivo "${m.name}"?`)) return;
    try {
      await api.delete(`/loss-reasons/${m.id}`);
      carregar();
    } catch {
      toast.error('Erro ao excluir');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Motivos de perda</h2>
        <Button size="sm" onClick={novo}>
          <Plus className="h-4 w-4 mr-1" />
          Novo motivo
        </Button>
      </div>

      <div className="rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30">
              <th className="text-left font-medium px-4 py-2">Motivo</th>
              <th className="text-left font-medium px-4 py-2">Observação</th>
              <th className="text-right font-medium px-4 py-2 w-24">Ações</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((m) => (
              <tr key={m.id} className="border-b last:border-b-0 hover:bg-muted/20">
                <td className="px-4 py-2">{m.name}</td>
                <td className="px-4 py-2">
                  {m.requiresNote ? <Badge variant="secondary">Obrigatória</Badge> : <span className="text-muted-foreground">Opcional</span>}
                </td>
                <td className="px-4 py-2 text-right">
                  <div className="flex justify-end gap-0.5">
                    <Button variant="ghost" size="icon-xs" onClick={() => editar(m)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon-xs" onClick={() => excluir(m)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {itens.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">
                  Nenhum motivo cadastrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar motivo' : 'Novo motivo de perda'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Nome</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={obrigatorio} onChange={(e) => setObrigatorio(e.target.checked)} />
              Exigir uma observação ao marcar este motivo
            </label>
          </div>
          <DialogFooter>
            <Button onClick={salvar}>{editando ? 'Salvar' : 'Criar motivo'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
