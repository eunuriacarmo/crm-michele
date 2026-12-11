import { Controller, Get, Post, Patch, Delete, Body, Param, NotFoundException, ConflictException } from '@nestjs/common';
import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentOrg } from '../../common/decorators/current-user.decorator';

class SalvarPastaDto {
  @IsString() @IsNotEmpty() name: string;
}
class AtualizarPastaDto {
  @IsString() @IsOptional() name?: string;
}

@Controller('pipeline-folders')
export class PipelineFoldersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll(@CurrentOrg() orgId: string) {
    return this.prisma.pipelineFolder.findMany({ where: { organizationId: orgId }, orderBy: [{ position: 'asc' }, { name: 'asc' }] });
  }

  @Roles('ADMIN') @Post()
  async create(@CurrentOrg() orgId: string, @Body() dto: SalvarPastaDto) {
    const ja = await this.prisma.pipelineFolder.findFirst({ where: { organizationId: orgId, name: dto.name } });
    if (ja) throw new ConflictException('Já existe uma pasta com esse nome');
    const total = await this.prisma.pipelineFolder.count({ where: { organizationId: orgId } });
    return this.prisma.pipelineFolder.create({ data: { organizationId: orgId, name: dto.name, position: total } });
  }

  @Roles('ADMIN') @Patch(':id')
  async update(@CurrentOrg() orgId: string, @Param('id') id: string, @Body() dto: AtualizarPastaDto) {
    const p = await this.prisma.pipelineFolder.findFirst({ where: { id, organizationId: orgId } });
    if (!p) throw new NotFoundException('Pasta não encontrada');
    return this.prisma.pipelineFolder.update({ where: { id }, data: dto });
  }

  @Roles('ADMIN') @Delete(':id')
  async remove(@CurrentOrg() orgId: string, @Param('id') id: string) {
    const p = await this.prisma.pipelineFolder.findFirst({ where: { id, organizationId: orgId } });
    if (!p) throw new NotFoundException('Pasta não encontrada');
    await this.prisma.pipelineFolder.delete({ where: { id } }); // os funis dentro ficam sem pasta
    return { ok: true };
  }
}
