import { Module } from '@nestjs/common';
import { MessCustomerPortalController } from './mess-customer.controller';
import { MessController } from './mess.controller';
import { MessService } from './mess.service';

@Module({
  controllers: [MessController, MessCustomerPortalController],
  providers: [MessService],
  exports: [MessService],
})
export class MessModule {}
