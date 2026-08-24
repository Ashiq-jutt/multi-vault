import { Transform, Type, plainToInstance } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

enum Environment {
  Development = 'development',
  Test = 'test',
  Staging = 'staging',
  Production = 'production',
}

/**
 * Boot-time environment validation. The process refuses to start with a missing
 * or obviously-insecure secret — a missing pepper in production is a security
 * incident, not a warning.
 */
class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment = Environment.Development;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  @IsString()
  @MinLength(1)
  DATABASE_URL!: string;

  @IsString()
  @MinLength(1)
  REDIS_URL!: string;

  @IsString()
  @MinLength(64, { message: 'JWT_PRIVATE_KEY must be a PEM-encoded RSA private key' })
  JWT_PRIVATE_KEY!: string;

  @IsString()
  @MinLength(64, { message: 'JWT_PUBLIC_KEY must be a PEM-encoded RSA public key' })
  JWT_PUBLIC_KEY!: string;

  @IsString()
  @MinLength(32, { message: 'PASSWORD_PEPPER must be at least 32 characters' })
  PASSWORD_PEPPER!: string;

  @IsString()
  @MinLength(64, { message: 'DATA_ENCRYPTION_KEY must be a 32-byte hex string' })
  DATA_ENCRYPTION_KEY!: string;

  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  ENABLE_SWAGGER?: boolean;
}

/** Values that must never survive into a deployed environment. */
const FORBIDDEN_DEFAULTS = [
  'changeme',
  'secret',
  'password',
  'development-only-do-not-use',
  '00000000000000000000000000000000',
];

export function validateEnv(config: Record<string, unknown>) {
  // Every env var arrives as a string; the DTO coerces explicitly via @Type /
  // @Transform rather than relying on reflection-driven implicit conversion.
  const validated = plainToInstance(EnvironmentVariables, config, {
    excludeExtraneousValues: false,
  });

  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const messages = errors
      .map((e) => `  - ${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${messages}`);
  }

  const isProdLike =
    validated.NODE_ENV === Environment.Production || validated.NODE_ENV === Environment.Staging;

  if (isProdLike) {
    const secrets: Array<[string, string]> = [
      ['PASSWORD_PEPPER', validated.PASSWORD_PEPPER],
      ['DATA_ENCRYPTION_KEY', validated.DATA_ENCRYPTION_KEY],
    ];
    for (const [name, value] of secrets) {
      if (FORBIDDEN_DEFAULTS.some((d) => value.toLowerCase().includes(d))) {
        throw new Error(`${name} still holds a development placeholder. Refusing to start.`);
      }
    }
    if (!validated.CORS_ORIGINS) {
      throw new Error('CORS_ORIGINS must be an explicit allow-list in production.');
    }
    if (validated.ENABLE_SWAGGER) {
      throw new Error('ENABLE_SWAGGER must be false in production.');
    }
  }

  return validated;
}
