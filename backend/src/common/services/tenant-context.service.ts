import { Injectable, Scope } from '@nestjs/common';

@Injectable({ scope: Scope.REQUEST })
export class TenantContextService {
  private _companyId: string | null = null;

  setCompanyId(companyId: string) {
    this._companyId = companyId;
  }

  getCompanyId(): string {
    if (!this._companyId) {
      throw new Error('Company ID not set in tenant context');
    }
    return this._companyId;
  }
}

