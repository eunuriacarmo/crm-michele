import { IsArray, IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateInboundWebhookDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  /** Só um rótulo para você se organizar (EDUZZ, HOTMART, FORMULARIO...). */
  @IsString()
  @IsOptional()
  @IsIn(['GENERIC', 'EDUZZ', 'HOTMART', 'KIWIFY', 'FORM'])
  provider?: string;

  /** Funil onde os novos leads entram. */
  @IsString()
  @IsNotEmpty()
  pipelineId: string;

  /** Nomes de tags aplicadas a todo lead que chegar por este endereço. */
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];
}

export class UpdateInboundWebhookDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  pipelineId?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
