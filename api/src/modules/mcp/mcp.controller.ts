import { Controller, All, Param, Req, Res } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { McpService } from './mcp.service';

// Endereço que se cadastra no Claude: https://<api>/mcp/<chave>
@Controller('mcp')
export class McpController {
  constructor(private readonly service: McpService) {}

  @Public()
  @All(':chave')
  async handle(@Param('chave') chave: string, @Req() req: any, @Res() res: any) {
    await this.service.atender(chave, req, res);
  }
}
