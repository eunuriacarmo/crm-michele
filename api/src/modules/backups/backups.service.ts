import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { spawn } from 'child_process';
import { createGzip } from 'zlib';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class BackupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  versaoAtual(): string {
    return this.config.get<string>('APP_VERSION') || process.env.APP_VERSION || 'desconhecida';
  }

  listar(orgId: string) {
    return this.prisma.backupLog.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  /** Gera um backup completo do banco (pg_dump comprimido) e envia direto para o navegador. */
  async baixar(orgId: string, userId: string, res: any) {
    const url = new URL(this.config.get<string>('DATABASE_URL') as string);
    url.searchParams.delete('schema'); // o pg_dump não aceita este parâmetro do Prisma

    const agora = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const carimbo = `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}_${pad(agora.getHours())}${pad(agora.getMinutes())}`;
    const versao = this.versaoAtual();
    const filename = `crm-michele-backup-${carimbo}-v${versao}.sql.gz`;

    const dump = spawn('pg_dump', ['--no-owner', '--no-privileges', '--clean', '--if-exists', url.toString()]);
    const gzip = createGzip();
    let tamanho = 0;
    let erro = '';
    let saiu: number | null = null;
    let cabecalhosEnviados = false;

    dump.stderr.on('data', (d) => (erro += d.toString()));
    dump.on('error', (e) => {
      erro += e.message;
      if (!cabecalhosEnviados) {
        res.status(500).json({ message: 'Não foi possível gerar o backup (pg_dump indisponível).' });
      } else res.destroy();
    });

    gzip.on('data', (parte: Buffer) => {
      if (!cabecalhosEnviados) {
        cabecalhosEnviados = true;
        res.setHeader('Content-Type', 'application/gzip');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
      }
      tamanho += parte.length;
      res.write(parte);
    });

    const terminou = new Promise<void>((resolve) => {
      dump.on('close', (code) => {
        saiu = code;
        gzip.end();
      });
      gzip.on('end', () => resolve());
    });
    dump.stdout.pipe(gzip, { end: false });

    await terminou;

    if (saiu !== 0) {
      // Backup incompleto: não registra e derruba a conexão para o download falhar.
      console.error('Falha no pg_dump:', erro.slice(0, 500));
      if (!cabecalhosEnviados) {
        res.status(500).json({ message: 'Falha ao gerar o backup.' });
      } else res.destroy();
      return;
    }

    res.end();

    const usuario = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    await this.prisma.backupLog.create({
      data: {
        organizationId: orgId,
        userId,
        userName: usuario?.name || usuario?.email || 'desconhecido',
        filename,
        sizeBytes: tamanho,
        appVersion: versao,
      },
    });
  }
}
