import { Controller, Get, Post, Patch, Delete, Body, Param, NotFoundException, ConflictException } from '@nestjs/common';
import { IsString, IsNotEmpty, IsOptional, IsBoolean } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentOrg } from '../../common/decorators/current-user.decorator';

class SalvarMotivoDto {
  @IsString() @IsNotEmpty() name: string;
  @IsBoolean() @IsOptional() requiresNote?: boolean;
}
class AtualizarMotivoDto {
  @IsString() @IsOptional() name?: string;
  @IsBoolean() @IsOptional() requiresNote?: boolean;
}

@Controller('loss-reasons')
export class LossReasonsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll(@CurrentOrg() orgId: string) {
    return this.prisma.lossReason.findMany({ where: { organizationId: orgId }, orderBy: [{ position: 'asc' }, { name: 'asc' }] });
  }

  @Roles('ADMIN') @Post()
  async create(@CurrentOrg() orgId: string, @Body() dto: SalvarMotivoDto) {
    const ja = await this.prisma.lossReason.findFirst({ where: { organizationId: orgId, name: dto.name } });
    if (ja) throw new ConflictException('Já existe um motivo com esse nome');
    const total = await this.prisma.lossReason.count({ where: { organizationId: orgId } });
    return this.prisma.lossReason.create({
      data: { organizationId: orgId, name: dto.name, requiresNote: dto.requiresNote ?? false, position: total },
    });
  }

  @Roles('ADMIN') @Patch(':id')
  async update(@CurrentOrg() orgId: string, @Param('id') id: string, @Body() dto: AtualizarMotivoDto) {
    const m = await this.prisma.lossReason.findFirst({ where: { id, organizationId: orgId } });
    if (!m) throw new NotFoundException('Motivo não encontrado');
    return this.prisma.lossReason.update({ where: { id }, data: dto });
  }

  @Roles('ADMIN') @Delete(':id')
  async remove(@CurrentOrg() orgId: string, @Param('id') id: string) {
    const m = await this.prisma.lossReason.findFirst({ where: { id, organizationId: orgId } });
    if (!m) throw new NotFoundException('Motivo não encontrado');
    await this.prisma.lossReason.delete({ where: { id } });
    return { ok: true };
  }
}
