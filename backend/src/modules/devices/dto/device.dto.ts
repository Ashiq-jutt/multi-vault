import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateDeviceDto {
  @ApiPropertyOptional({ example: 'Work phone' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ description: 'Trusted devices skip the new-device security alert' })
  @IsOptional()
  @IsBoolean()
  trusted?: boolean;
}

export class RegisterPushTokenDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  token!: string;

  @ApiProperty({ enum: ['fcm', 'apns'] })
  @IsIn(['fcm', 'apns'])
  provider!: 'fcm' | 'apns';
}
