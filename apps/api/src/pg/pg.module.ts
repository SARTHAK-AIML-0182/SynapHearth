import { Module } from '@nestjs/common';
import { PgOperationsService } from './pg-operations.service';
import { PgResidentPortalController } from './pg-resident.controller';
import { PgStructureService } from './pg-structure.service';
import { PgController } from './pg.controller';

@Module({
  controllers: [PgController, PgResidentPortalController],
  providers: [PgStructureService, PgOperationsService],
  exports: [PgStructureService, PgOperationsService],
})
export class PgModule {}
