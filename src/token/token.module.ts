import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppConfigModule } from '../config/app-config.module.js';
import { AppConfigService } from '../config/app-config.service.js';
import { TokenService } from './token.service.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        secret: config.jwtSecret,
        signOptions: {
          algorithm: 'HS256',
          // A number is read as seconds.
          expiresIn: config.jwtExpiresIn,
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    AppConfigModule,
  ],
  providers: [TokenService],
  exports: [TokenService],
})
export class TokenModule {}
