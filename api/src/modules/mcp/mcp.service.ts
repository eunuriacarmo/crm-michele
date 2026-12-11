import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import axios from 'axios';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { PrismaService } from '../../prisma/prisma.service';
import { ApiKeysService } from '../api-keys/api-keys.service';
import { registerLeadTools } from './tools/leads';
import { registerPipelineTools } from './tools/pipelines';
import { registerDashboardTools } from './tools/dashboard';
import { registerTeamTools } from './tools/team';

/**
 * Servidor MCP dentro do próprio CRM. Cada chave de API (escopo "mcp") age como a
 * pessoa que a criou: tem exatamente as mesmas permissões dela (Administrador, SDR ou Closer).
 * Para isso, o MCP chama a própria API com um token de curta duração dessa pessoa.
 */
@Injectable()
export class McpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly keys: ApiKeysService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async atender(chave: string, req: any, res: any) {
    const apiKey = await this.keys.validateKey(chave);
    const escopos = Array.isArray(apiKey?.scopes) ? (apiKey!.scopes as string[]) : [];
    if (!apiKey || !escopos.includes('mcp')) {
      throw new UnauthorizedException('Chave inválida, revogada ou sem permissão de MCP.');
    }

    const membro = await this.prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: apiKey.createdBy, organizationId: apiKey.organizationId },
      },
      include: { user: { select: { email: true, isActive: true } } },
    });
    if (!membro || !membro.user.isActive) {
      throw new UnauthorizedException('A pessoa dona desta chave não tem mais acesso.');
    }

    const token = this.jwt.sign(
      { sub: apiKey.createdBy, email: membro.user.email, orgId: apiKey.organizationId, role: membro.role },
      { secret: this.config.get('JWT_SECRET'), expiresIn: '5m' },
    );
    const porta = this.config.get('API_PORT', 3333);
    const client = axios.create({
      baseURL: `http://127.0.0.1:${porta}`,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });
    // A API embrulha respostas em { data }; os tools esperam o conteúdo direto.
    client.interceptors.response.use((r) => {
      if (r.data && typeof r.data === 'object' && 'data' in r.data && !Array.isArray(r.data)) {
        const { data, meta } = r.data as any;
        r.data = meta ? { data, meta } : data;
      }
      return r;
    });

    const server = new McpServer({ name: 'crm-michele', version: '1.0.0' });
    registerLeadTools(server, client);
    registerPipelineTools(server, client);
    registerDashboardTools(server, client);
    registerTeamTools(server, client);

    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => {
      transport.close();
      server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }
}
