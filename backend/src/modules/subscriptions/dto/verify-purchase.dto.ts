import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class VerifyAppleReceiptDto {
  @ApiProperty({ description: 'Base64 App Store receipt from StoreKit' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200_000)
  receipt!: string;
}

export class VerifyGooglePurchaseDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  purchaseToken!: string;

  @ApiProperty({ example: 'multivault_pro_monthly' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  productId!: string;
}
