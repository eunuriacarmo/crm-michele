'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { KeyRound, Copy, Loader2, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import api from '@/lib/api';

interface Chave {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  isActive: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

export default function ChavesApiPage() {
  const [chaves, setChaves] = useState<Chave[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [criando, setCriando] = useState(false);
  const [nova, setNova] = useState<{ nome: string; endereco: string } | null>(null);

  async function carregar() {
    try {
      const { data } = await api.get('/api-keys');
      setChaves(data.data ?? data);
    } catch {
      toast.error('Não foi possível carregar as chaves');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function criar() {
    if (!nome.trim()) return;
    setCriando(true);
    try {
      const { data } = await api.post('/api-keys', { name: nome.trim(), scopes: ['mcp'] });
      const chave = data.data ?? data;
      setNova({ nome: chave.name, endereco: `${API_URL}/mcp/${chave.key}` });
      setAberto(false);
      setNome('');
      carregar();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Erro ao criar a chave');
    } finally {
      setCriando(false);
    }
  }

  async function revogar(c: Chave) {
    if (!window.confirm(`Revogar a chave "${c.name}"? Quem usa essa chave perde o acesso na hora.`)) return;
    try {
      await api.delete(`/api-keys/${c.id}`);
      toast.success('Chave revogada');
      carregar();
    } catch {
      toast.error('Erro ao revogar a chave');
    }
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      toast.success('Copiado');
    } catch {
      toast.error('Não foi possível copiar. Selecione e copie manualmente.');
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-semibold">Chaves de API</h2>
        <Button size="sm" onClick={() => setAberto(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Nova chave
        </Button>
      </div>
      <p className="text-sm text-muted-foreground mb-4 max-w-2xl">
        Cada pessoa usa a sua própria chave para conectar o Claude ao CRM. A chave age com as mesmas
        permissões de quem a criou. Se uma chave vazar ou a pessoa sair, é só revogar.
      </p>

      {nova && (
        <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 max-w-2xl">
          <p className="text-sm font-medium mb-1">Chave "{nova.nome}" criada</p>
          <p className="text-xs text-muted-foreground mb-2">
            Copie agora: por segurança, este endereço não aparece de novo. No Claude, vá em
            Configurações, Conectores, Adicionar conector personalizado, e cole o endereço abaixo.
          </p>
          <div className="flex gap-2">
            <Input readOnly value={nova.endereco} className="font-mono text-xs" />
            <Button size="sm" variant="outline" onClick={() => copiar(nova.endereco)}>
              <Copy className="h-4 w-4 mr-1" />
              Copiar
            </Button>
          </div>
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => setNova(null)}>
            Já copiei
          </Button>
        </div>
      )}

      {carregando ? (
        <Skeleton className="h-24 w-full" />
      ) : chaves.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma chave criada ainda.</p>
      ) : (
        <div className="rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left font-medium px-4 py-2">Nome</th>
                <th className="text-left font-medium px-4 py-2">Início da chave</th>
                <th className="text-left font-medium px-4 py-2">Último uso</th>
                <th className="text-left font-medium px-4 py-2">Situação</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {chaves.map((c) => (
                <tr key={c.id} className="border-b last:border-b-0">
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 text-muted-foreground" />
                      {c.name}
                    </div>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-muted-foreground">{c.prefix}…</td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {c.lastUsedAt ? new Date(c.lastUsedAt).toLocaleString('pt-BR') : 'Nunca'}
                  </td>
                  <td className="px-4 py-2">
                    <Badge variant="secondary" className="text-xs">
                      {c.isActive ? 'Ativa' : 'Revogada'}
                    </Badge>
                  </td>
                  <td className="px-4 py-2 text-right">
                    {c.isActive && (
                      <Button size="sm" variant="ghost" onClick={() => revogar(c)}>
                        Revogar
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova chave de API</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label>Nome da chave</Label>
              <Input
                placeholder="Claude da Núria"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Use o nome de quem vai usar, para saber qual revogar depois.
              </p>
            </div>
            <Button onClick={criar} disabled={criando || !nome.trim()} className="w-full">
              {criando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar chave
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
