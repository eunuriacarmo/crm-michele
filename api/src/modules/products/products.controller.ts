import { Controller, Get, Post, Patch, Delete, Body, Param } from '@nestjs/common';
import { IsString, IsNotEmpty, IsOptional, IsInt, Min, IsBoolean } from 'class-validator';
import { ProductsService } from './products.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentOrg } from '../../common/decorators/current-user.decorator';

class SalvarProdutoDto {
  @IsString() @IsNotEmpty() name: string;
  @IsString() @IsOptional() sku?: string;
  @IsInt() @Min(0) @IsOptional() priceCents?: number;
  @IsBoolean() @IsOptional() isActive?: boolean;
}
class AtualizarProdutoDto {
  @IsString() @IsOptional() name?: string;
  @IsString() @IsOptional() sku?: string;
  @IsInt() @Min(0) @IsOptional() priceCents?: number;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

@Controller('products')
export class ProductsController {
  constructor(private readonly service: ProductsService) {}

  @Get() findAll(@CurrentOrg() orgId: string) { return this.service.findAll(orgId); }

  @Roles('ADMIN') @Post()
  create(@CurrentOrg() orgId: string, @Body() dto: SalvarProdutoDto) { return this.service.create(orgId, dto); }

  @Roles('ADMIN') @Patch(':id')
  update(@CurrentOrg() orgId: string, @Param('id') id: string, @Body() dto: AtualizarProdutoDto) {
    return this.service.update(orgId, id, dto);
  }

  @Roles('ADMIN') @Delete(':id')
  remove(@CurrentOrg() orgId: string, @Param('id') id: string) { return this.service.remove(orgId, id); }
}
