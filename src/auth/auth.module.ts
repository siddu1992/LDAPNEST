import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SamlStrategy } from './strategies/saml.strategy';
import { LdapStrategy } from './strategies/ldap.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import samlConfig from '../config/saml.config';
import ldapConfig from '../config/ldap.config';

import { AzureAdService } from './azure-ad.service';

@Module({
    imports: [
        ConfigModule.forFeature(samlConfig),
        ConfigModule.forFeature(ldapConfig),
        PassportModule.register({ session: true }),
        JwtModule.registerAsync({
            imports: [ConfigModule],
            useFactory: async (configService: ConfigService) => ({
                secret: configService.get<string>('JWT_SECRET') || 'your-super-secret-jwt-key-change-this-in-production',
                signOptions: {
                    expiresIn: configService.get<string>('JWT_EXPIRATION') || '1h',
                },
            }),
            inject: [ConfigService],
        }),
    ],
    controllers: [AuthController],
    providers: [AuthService, SamlStrategy, LdapStrategy, JwtStrategy, AzureAdService],
    exports: [AuthService, AzureAdService],
})
export class AuthModule { }
