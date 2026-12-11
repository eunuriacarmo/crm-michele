import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ApiKeysModule } from '../api-keys/api-keys.module';
import { McpController } from './mcp.controller';
import { McpService } from './mcp.service';

@Module({
  imports: [JwtModule.register({}), ApiKeysModule],
  controllers: [McpController],
  providers: [McpService],
})
export class McpModule {}
