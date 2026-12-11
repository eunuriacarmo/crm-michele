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

interface Produto {
  id: string;
  name: string;
  sku?: string | null;
  priceCents: number;
  isActive: boolean;
}

const reais = (c: number) =>
  (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Converte "1.234,56" ou "1234.56" em centavos.
const paraCentavos = (v: string) => {
  const n = v.replace(/\./g, '').replace(',', '.');
  const x = parseFloat(n);
  return Number.isFinite(x) ? Math.round(x * 100) : 0;
};

export default function ProdutosPage() {
  const [itens, setItens] = useState<Produto[]>([]);
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<Produto | null>(null);
  const [nome, setNome] = useState('');
  const [sku, setSku] = useState('');
  const [preco, setPreco] = useState('0,00');

  const carregar = useCallback(async () => {
    try {
      const r = await api.get('/products');
      setItens(r.data.data);
    } catch {
      toast.error('Erro ao carregar os produtos');
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const novo = () => {
    setEditando(null);
    setNome('');
    setSku('');
    setPreco('0,00');
    setAberto(true);
  };

  const editar = (p: Produto) => {
    setEditando(p);
    setNome(p.name);
    setSku(p.sku ?? '');
    setPreco((p.priceCents / 100).toFixed(2).replace('.', ','));
    setAberto(true);
  };

  const salvar = async () => {
    if (!nome.trim()) return;
    const corpo = { name: nome.trim(), sku: sku.trim(), priceCents: paraCentavos(preco) };
    try {
      if (editando) await api.patch(`/products/${editando.id}`, corpo);
      else await api.post('/products', corpo);
      toast.success('Produto salvo');
      setAberto(false);
      carregar();
    } catch {
      toast.error('Erro ao salvar (o nome já existe?)');
    }
  };

  const excluir = async (p: Produto) => {
    if (!confirm(`Excluir o produto "${p.name}"? Se já foi vendido, ele só será desativado.`)) return;
    try {
      await api.delete(`/products/${p.id}`);
      carregar();
    } catch {
      toast.error('Erro ao excluir');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Produtos</h2>
        <Button size="sm" onClick={novo}>
          <Plus className="h-4 w-4 mr-1" />
          Novo produto
        </Button>
      </div>

      <div className="rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30">
              <th className="text-left font-medium px-4 py-2">Nome</th>
              <th className="text-left font-medium px-4 py-2">SKU</th>
              <th className="text-left font-medium px-4 py-2">Preço</th>
              <th className="text-right font-medium px-4 py-2 w-24">Ações</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((p) => (
              <tr key={p.id} className="border-b last:border-b-0 hover:bg-muted/20">
                <td className="px-4 py-2">
                  {p.name} {!p.isActive && <Badge variant="outline">Desativado</Badge>}
                </td>
                <td className="px-4 py-2 text-muted-foreground">{p.sku || '—'}</td>
                <td className="px-4 py-2">{reais(p.priceCents)}</td>
                <td className="px-4 py-2 text-right">
                  <div className="flex justify-end gap-0.5">
                    <Button variant="ghost" size="icon-xs" onClick={() => editar(p)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon-xs" onClick={() => excluir(p)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {itens.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                  Nenhum produto cadastrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar produto' : 'Novo produto'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Nome</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>SKU (categoria)</Label>
              <Input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Ex: produto de entrada" />
            </div>
            <div className="space-y-1">
              <Label>Preço (R$)</Label>
              <Input value={preco} onChange={(e) => setPreco(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={salvar}>{editando ? 'Salvar' : 'Criar produto'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
