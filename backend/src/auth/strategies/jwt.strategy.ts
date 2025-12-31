import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { Inject } from '@nestjs/common';

export interface JwtPayload {
  sub: string; // user id
  email: string;
  companyId: string;
  role: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    @Inject('DATABASE_POOL') private pool: Pool,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET', 'your-secret-key'),
    });
  }

  async validate(payload: JwtPayload) {
    // Verify user still exists and is active
    const userResult = await this.pool.query(
      `SELECT u.id, u.email, uc.company_id, uc.role, uc.is_active
       FROM auth.users u
       JOIN public.users_companies uc ON u.id = uc.user_id
       WHERE u.id = $1 AND uc.company_id = $2 AND uc.is_active = true`,
      [payload.sub, payload.companyId],
    );

    if (userResult.rows.length === 0) {
      throw new UnauthorizedException('User not found or inactive');
    }

    return {
      userId: payload.sub,
      email: payload.email,
      companyId: payload.companyId,
      role: payload.role,
    };
  }
}

