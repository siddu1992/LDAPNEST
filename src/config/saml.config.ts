import { registerAs } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';

export default registerAs('saml', () => {
    const privateKeyPath = path.join(process.cwd(), 'saml.key');
    let privateKey = null;

    if (fs.existsSync(privateKeyPath)) {
        privateKey = fs.readFileSync(privateKeyPath, 'utf8');
    }

    const tenantId = process.env.AZURE_AD_TENANT_ID;
    const defaultEntryPoint = tenantId
        ? `https://login.microsoftonline.com/${tenantId}/saml2`
        : null;

    return {
        // SAML Service Provider (SP) Configuration
        callbackUrl: process.env.SAML_CALLBACK_URL || 'http://localhost:3000/auth/saml/callback',
        entryPoint: process.env.AZURE_AD_ENTRY_POINT || defaultEntryPoint,
        issuer: process.env.SAML_ENTITY_ID || 'http://localhost:3000',

        // Azure AD Identity Provider (IdP) Configuration
        identityProviderUrl: process.env.AZURE_AD_METADATA_URL,
        cert: process.env.AZURE_AD_CERT || 'dummy-cert-for-initial-boot',

        // Standard Business Approach: Sign requests with our private key
        privateKey: process.env.SAML_PRIVATE_KEY || privateKey,
        signatureAlgorithm: 'sha256',
        wantAssertionsSigned: true,

        // Additional SAML options
        acceptedClockSkewMs: -1,
        disableRequestedAuthnContext: true,
        forceAuthn: false,
        skipRequestCompression: false,
        authnRequestBinding: 'HTTP-Redirect', // cleaner than HTTP-POST for login

        // Logout configuration (optional)
        logoutUrl: process.env.AZURE_AD_LOGOUT_URL,
        logoutCallbackUrl: process.env.SAML_LOGOUT_CALLBACK_URL || 'http://localhost:3000/auth/saml/logout/callback',
    };
});
