import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export class ProductDto {
  name: string;
  sku?: string;
  priceCents?: number;
  isActive?: boolean;
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(orgId: string) {
    return this.prisma.product.findMany({ where: { organizationId: orgId }, orderBy: { name: 'asc' } });
  }

  async create(orgId: string, dto: ProductDto) {
    const exists = await this.prisma.product.findFirst({ where: { organizationId: orgId, name: dto.name } });
    if (exists) throw new ConflictException('Já existe um produto com esse nome');
    return this.prisma.product.create({
      data: { organizationId: orgId, name: dto.name, sku: dto.sku || null, priceCents: dto.priceCents ?? 0 },
    });
  }

  async update(orgId: string, id: string, dto: Partial<ProductDto>) {
    const p = await this.prisma.product.findFirst({ where: { id, organizationId: orgId } });
    if (!p) throw new NotFoundException('Produto não encontrado');
    return this.prisma.product.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.sku !== undefined && { sku: dto.sku || null }),
        ...(dto.priceCents !== undefined && { priceCents: dto.priceCents }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async remove(orgId: string, id: string) {
    const p = await this.prisma.product.findFirst({ where: { id, organizationId: orgId } });
    if (!p) throw new NotFoundException('Produto não encontrado');
    const emUso = await this.prisma.leadProduct.count({ where: { productId: id } });
    if (emUso > 0) {
      // Já vendido: não apaga, só desativa, para não perder o histórico.
      return this.prisma.product.update({ where: { id }, data: { isActive: false } });
    }
    return this.prisma.product.delete({ where: { id } });
  }
}
