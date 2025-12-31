import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { TenantContextService } from '../services/tenant-context.service';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private tenantContextService: TenantContextService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const companyId = request.user?.companyId;

    if (!companyId) {
      return false;
    }

    this.tenantContextService.setCompanyId(companyId);
    return true;
  }
}

