import { Module } from '@nestjs/common';
import { LossReasonsController } from './loss-reasons.controller';

@Module({ controllers: [LossReasonsController] })
export class LossReasonsModule {}
