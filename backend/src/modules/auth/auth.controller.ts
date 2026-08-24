import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Ctx, RequestContext } from '../../common/decorators/device-context.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { AuthService } from './auth.service';
import { MfaService } from './mfa.service';
import { TokenService } from '../sessions/token.service';
import {
  ActivateMfaDto,
  ChangePasswordDto,
  DisableMfaDto,
  ForgotPasswordDto,
  LoginDto,
  MfaVerifyDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
} from './dto/auth.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
    private readonly mfa: MfaService,
  ) {}

  @Public()
  @Post('register')
  @RateLimit({ limit: 5, windowSeconds: 3600, by: 'ip' })
  @ApiOperation({ summary: 'Create a MultiVault account' })
  register(@Body() dto: RegisterDto, @Ctx() ctx: RequestContext) {
    return this.auth.register(dto, ctx);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 10, windowSeconds: 60, by: 'ip' })
  @ApiOperation({ summary: 'Sign in; returns an MFA challenge when 2FA is enabled' })
  login(@Body() dto: LoginDto, @Ctx() ctx: RequestContext) {
    return this.auth.login(dto, ctx);
  }

  @Public()
  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 10, windowSeconds: 300, by: 'ip' })
  @ApiOperation({ summary: 'Complete a two-step sign-in with a TOTP or recovery code' })
  verifyMfa(@Body() dto: MfaVerifyDto, @Ctx() ctx: RequestContext) {
    return this.auth.verifyMfa(dto, ctx);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 30, windowSeconds: 60, by: 'ip' })
  @ApiOperation({ summary: 'Rotate the refresh token and get a fresh access token' })
  async refresh(@Body() dto: RefreshTokenDto, @Ctx() ctx: RequestContext) {
    return { tokens: await this.tokens.rotate(dto.refreshToken, ctx.ip, ctx.userAgent) };
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Sign out this session' })
  async logout(
    @CurrentUser('id') userId: string,
    @Body() dto: RefreshTokenDto,
    @Ctx() ctx: RequestContext,
  ) {
    await this.auth.logout(dto.refreshToken, userId, ctx);
  }

  @ApiBearerAuth()
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign out every other session, keeping this one' })
  logoutAll(@CurrentUser() user: AuthenticatedUser, @Ctx() ctx: RequestContext) {
    return this.auth.logoutAll(user.id, user.sessionId, ctx);
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(HttpStatus.ACCEPTED)
  @RateLimit({ limit: 3, windowSeconds: 900, by: 'email' })
  @ApiOperation({ summary: 'Request a password reset link (always accepted)' })
  forgotPassword(@Body() dto: ForgotPasswordDto, @Ctx() ctx: RequestContext) {
    return this.auth.forgotPassword(dto, ctx);
  }

  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RateLimit({ limit: 5, windowSeconds: 900, by: 'ip' })
  @ApiOperation({ summary: 'Complete a password reset; signs out all devices' })
  async resetPassword(@Body() dto: ResetPasswordDto, @Ctx() ctx: RequestContext) {
    await this.auth.resetPassword(dto, ctx);
  }

  @ApiBearerAuth()
  @Post('password/change')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 5, windowSeconds: 900, by: 'user' })
  @ApiOperation({ summary: 'Change password; signs out every other device' })
  changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.auth.changePassword(user.id, dto, user.sessionId, ctx);
  }

  @ApiBearerAuth()
  @Post('mfa/enroll')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 5, windowSeconds: 300, by: 'user' })
  @ApiOperation({ summary: 'Begin two-factor enrolment; returns a secret and QR code' })
  enrollMfa(@CurrentUser() user: AuthenticatedUser) {
    return this.mfa.enroll(user.id, user.email);
  }

  @ApiBearerAuth()
  @Post('mfa/activate')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 10, windowSeconds: 300, by: 'user' })
  @ApiOperation({ summary: 'Activate 2FA; returns single-use recovery codes' })
  activateMfa(@CurrentUser('id') userId: string, @Body() dto: ActivateMfaDto) {
    return this.mfa.activate(userId, dto.code);
  }

  @ApiBearerAuth()
  @Post('mfa/disable')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RateLimit({ limit: 5, windowSeconds: 900, by: 'user' })
  @ApiOperation({ summary: 'Turn off 2FA (requires password and a current code)' })
  async disableMfa(@CurrentUser('id') userId: string, @Body() dto: DisableMfaDto) {
    await this.mfa.disable(userId, dto.password, dto.code);
  }

  @ApiBearerAuth()
  @Post('mfa/recovery-codes')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 3, windowSeconds: 3600, by: 'user' })
  @ApiOperation({ summary: 'Replace recovery codes with a fresh set' })
  async regenerateRecoveryCodes(@CurrentUser('id') userId: string) {
    return { recoveryCodes: await this.mfa.regenerateRecoveryCodes(userId) };
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Current user, subscription and entitlements' })
  me(@CurrentUser('id') userId: string) {
    return this.auth.me(userId);
  }
}
