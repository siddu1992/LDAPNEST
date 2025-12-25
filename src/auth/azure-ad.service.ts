import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AzureAdService {
    constructor(private configService: ConfigService) { }

    async validateCredentials(email: string, password: string): Promise<any> {
        const tenantId = this.configService.get<string>('AZURE_AD_TENANT_ID');
        const clientId = this.configService.get<string>('AZURE_AD_CLIENT_ID');
        const clientSecret = this.configService.get<string>('AZURE_AD_CLIENT_SECRET');

        const url = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
        console.log(url)
        const params = new URLSearchParams();
        params.append('grant_type', 'password');
        params.append('client_id', clientId);
        params.append('client_secret', clientSecret);
        params.append('username', email);
        params.append('password', password);
        params.append('scope', 'openid profile email User.Read');

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: params.toString(),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new UnauthorizedException(data.error_description || 'Azure AD authentication failed');
            }

            // If successful, data will contain access_token, id_token, etc.
            return {
                email: email,
                accessToken: data.access_token,
                idToken: data.id_token,
                expiresIn: data.expires_in,
            };
        } catch (error) {
            if (error instanceof UnauthorizedException) {
                throw error;
            }
            throw new UnauthorizedException('An error occurred during Azure AD authentication');
        }
    }
}
