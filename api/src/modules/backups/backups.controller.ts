import { Controller, Get, Post, Res } from '@nestjs/common';
import { BackupsService } from './backups.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentOrg, CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUser } from '../../common/decorators/current-user.decorator';

@Controller('backups')
@Roles('ADMIN')
export class BackupsController {
  constructor(private readonly service: BackupsService) {}

  @Get()
  async listar(@CurrentOrg() orgId: string) {
    return { historico: await this.service.listar(orgId), versaoAtual: this.service.versaoAtual() };
  }

  @Post('download')
  async baixar(@CurrentOrg() orgId: string, @CurrentUser() user: JwtUser, @Res() res: any) {
    await this.service.baixar(orgId, user.sub, res);
  }
}
