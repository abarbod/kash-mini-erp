import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { Inject } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    @Inject('DATABASE_POOL') private pool: Pool,
  ) {}

  async register(registerDto: RegisterDto) {
    const { email, password, name, companyName } = registerDto;

    // Check if user already exists
    const existingUser = await this.pool.query(
      'SELECT id FROM auth.users WHERE email = $1',
      [email],
    );

    if (existingUser.rows.length > 0) {
      throw new ConflictException('User with this email already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Start transaction
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Create user in auth.users (assuming Supabase auth or similar)
      // For MVP, we'll create a simple users table in public schema
      const userResult = await client.query(
        `INSERT INTO auth.users (email, encrypted_password, created_at, updated_at)
         VALUES ($1, $2, NOW(), NOW())
         RETURNING id, email, created_at`,
        [email, hashedPassword],
      );

      const userId = userResult.rows[0].id;

      // Create company
      const companyResult = await client.query(
        `INSERT INTO public.companies (name, base_currency, vat_registered, inventory_cost_method, created_at, updated_at)
         VALUES ($1, 'SAR', true, 'last_cost', NOW(), NOW())
         RETURNING id, name, base_currency`,
        [companyName],
      );

      const companyId = companyResult.rows[0].id;

      // Create user-company relationship with owner role
      await client.query(
        `INSERT INTO public.users_companies (user_id, company_id, role, is_active, created_at, updated_at)
         VALUES ($1, $2, 'owner', true, NOW(), NOW())`,
        [userId, companyId],
      );

      await client.query('COMMIT');

      // Generate JWT token
      const payload = {
        sub: userId,
        email: email,
        companyId: companyId,
        role: 'owner',
      };

      const token = this.jwtService.sign(payload);

      return {
        token,
        user: { id: userId, email },
        company: { id: companyId, name: companyName },
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    // Find user
    const userResult = await this.pool.query(
      `SELECT u.id, u.email, u.encrypted_password, uc.company_id, uc.role
       FROM auth.users u
       JOIN public.users_companies uc ON u.id = uc.user_id
       WHERE u.email = $1 AND uc.is_active = true
       LIMIT 1`,
      [email],
    );

    if (userResult.rows.length === 0) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const user = userResult.rows[0];

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.encrypted_password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Get company info
    const companyResult = await this.pool.query(
      'SELECT id, name, base_currency FROM public.companies WHERE id = $1',
      [user.company_id],
    );

    const company = companyResult.rows[0];

    // Generate JWT token
    const payload = {
      sub: user.id,
      email: user.email,
      companyId: user.company_id,
      role: user.role,
    };

    const token = this.jwtService.sign(payload);

    return {
      token,
      user: { id: user.id, email: user.email },
      company: { id: company.id, name: company.name },
    };
  }

  async validateUser(userId: string, companyId: string) {
    const result = await this.pool.query(
      `SELECT u.id, u.email, uc.company_id, uc.role
       FROM auth.users u
       JOIN public.users_companies uc ON u.id = uc.user_id
       WHERE u.id = $1 AND uc.company_id = $2 AND uc.is_active = true`,
      [userId, companyId],
    );

    if (result.rows.length === 0) {
      return null;
    }

    const user = result.rows[0];
    const companyResult = await this.pool.query(
      'SELECT id, name FROM public.companies WHERE id = $1',
      [companyId],
    );

    return {
      user: { id: user.id, email: user.email },
      company: companyResult.rows[0],
      role: user.role,
    };
  }
}

