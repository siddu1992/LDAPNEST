import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, Profile, VerifiedCallback } from 'passport-saml';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SamlStrategy extends PassportStrategy(Strategy, 'saml') {
    constructor(private configService: ConfigService) {
        const cert = configService.get<string>('saml.cert');
        const entryPoint = configService.get<string>('saml.entryPoint');

        if (!cert || cert === 'dummy-cert-for-initial-boot') {
            console.warn('⚠️  Azure AD IdP Certificate (AZURE_AD_CERT) is missing. Response verification will fail.');
        }

        if (!entryPoint || entryPoint === 'https://example.com/login') {
            console.warn('⚠️  SAML Entry Point is missing or invalid. Redirect will fail.');
        } else {
            console.log(`✅ SAML Entry Point: ${entryPoint}`);
        }

        super({
            callbackUrl: configService.get<string>('saml.callbackUrl'),
            entryPoint: entryPoint || 'https://example.com/login', // Fallback to prevent crash
            issuer: configService.get<string>('saml.issuer'),
            cert: cert || 'dummy-cert', // Fallback to prevent crash
            privateKey: configService.get<string>('saml.privateKey'),
            signatureAlgorithm: configService.get<string>('saml.signatureAlgorithm'),
            identityProviderUrl: configService.get<string>('saml.identityProviderUrl'),
            acceptedClockSkewMs: configService.get<number>('saml.acceptedClockSkewMs'),
            disableRequestedAuthnContext: configService.get<boolean>('saml.disableRequestedAuthnContext'),
            forceAuthn: configService.get<boolean>('saml.forceAuthn'),
            skipRequestCompression: configService.get<boolean>('saml.skipRequestCompression'),
            authnRequestBinding: configService.get<string>('saml.authnRequestBinding'),
        });
    }

    async validate(profile: Profile, done: VerifiedCallback): Promise<any> {
        try {
            // Extract user information from SAML profile
            const user = {
                id: profile.nameID || profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'],
                email: profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] ||
                    profile.email ||
                    profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'],
                firstName: profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname'] ||
                    profile.givenName ||
                    profile.firstName,
                lastName: profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname'] ||
                    profile.surname ||
                    profile.lastName,
                displayName: profile['http://schemas.microsoft.com/identity/claims/displayname'] ||
                    profile.displayName ||
                    `${profile.firstName || ''} ${profile.lastName || ''}`.trim(),
                groups: profile['http://schemas.microsoft.com/ws/2008/06/identity/claims/groups'] || [],
                roles: profile['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] || [],
            };

            return done(null, user);
        } catch (error) {
            return done(error);
        }
    }

    generateMetadata() {
        // Type cast to any to access the internal strategy instance methods
        const strategy = (this as any)._strategy;
        if (strategy && strategy.generateServiceProviderMetadata) {
            const decryptionCert = null; // No decryption cert for now
            const signingCert = this.configService.get<string>('saml.cert');
            return strategy.generateServiceProviderMetadata(decryptionCert, signingCert);
        }
        return null;
    }
}
