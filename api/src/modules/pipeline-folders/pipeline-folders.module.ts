import { Module } from '@nestjs/common';
import { PipelineFoldersController } from './pipeline-folders.controller';

@Module({ controllers: [PipelineFoldersController] })
export class PipelineFoldersModule {}
