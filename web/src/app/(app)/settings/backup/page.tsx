'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import api from '@/lib/api';

interface Registro {
  id: string;
  userName: string;
  filename: string;
  sizeBytes: number;
  appVersion: string;
  createdAt: string;
}

function tamanho(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function BackupPage() {
  const [historico, setHistorico] = useState<Registro[]>([]);
  const [versao, setVersao] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [baixando, setBaixando] = useState(false);

  async function carregar() {
    try {
      const { data } = await api.get('/backups');
      const corpo = data.data ?? data;
      setHistorico(corpo.historico ?? []);
      setVersao(corpo.versaoAtual ?? '');
    } catch {
      toast.error('Não foi possível carregar o histórico de backups');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function baixar() {
    setBaixando(true);
    try {
      const resp = await api.post('/backups/download', {}, { responseType: 'blob', timeout: 10 * 60 * 1000 });
      const cd: string = resp.headers['content-disposition'] || '';
      const nome = /filename="?([^";]+)"?/.exec(cd)?.[1] || 'crm-backup.sql.gz';
      const url = URL.createObjectURL(resp.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = nome;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Backup baixado');
      carregar();
    } catch {
      toast.error('Não foi possível gerar o backup');
    } finally {
      setBaixando(false);
    }
  }

  return (
    <div>
      <h2 className="text-lg font-semibold mb-2">Backup</h2>
      <p className="text-sm text-muted-foreground mb-4 max-w-2xl">
        Baixa uma cópia completa do CRM (leads, funis, tags, automações, equipe) para o seu computador.
        Faça isso sempre que concluir uma versão ou uma mudança grande. Guarde o arquivo em um lugar seguro:
        ele contém os dados dos clientes.
      </p>

      <div className="flex items-center gap-4 mb-6">
        <Button onClick={baixar} disabled={baixando}>
          {baixando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          {baixando ? 'Gerando backup…' : 'Baixar backup'}
        </Button>
        {versao && <span className="text-sm text-muted-foreground">Versão do CRM: {versao}</span>}
      </div>

      <h3 className="text-sm font-medium text-muted-foreground mb-2">Histórico de backups</h3>
      {carregando ? (
        <Skeleton className="h-24 w-full" />
      ) : historico.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum backup baixado ainda.</p>
      ) : (
        <div className="rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left font-medium px-4 py-2">Data</th>
                <th className="text-left font-medium px-4 py-2">Quem baixou</th>
                <th className="text-left font-medium px-4 py-2">Versão</th>
                <th className="text-left font-medium px-4 py-2">Tamanho</th>
                <th className="text-left font-medium px-4 py-2">Arquivo</th>
              </tr>
            </thead>
            <tbody>
              {historico.map((r) => (
                <tr key={r.id} className="border-b last:border-b-0">
                  <td className="px-4 py-2">{new Date(r.createdAt).toLocaleString('pt-BR')}</td>
                  <td className="px-4 py-2">{r.userName}</td>
                  <td className="px-4 py-2">{r.appVersion}</td>
                  <td className="px-4 py-2">{tamanho(r.sizeBytes)}</td>
                  <td className="px-4 py-2 font-mono text-xs text-muted-foreground">{r.filename}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
