import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as ldap from 'ldapjs';
import { AzureAdService } from './azure-ad.service';

@Injectable()
export class AuthService {
    constructor(
        private jwtService: JwtService,
        private azureAdService: AzureAdService
    ) { }

    async generateToken(user: any) {
        const payload = {
            sub: user.id || user.email,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            displayName: user.displayName,
            groups: user.groups,
            roles: user.roles,
        };

        return {
            access_token: this.jwtService.sign(payload),
            token_type: 'Bearer',
            expires_in: 3600, // 1 hour
            user: {
                id: user.id || user.email,
                email: user.email,
                displayName: user.displayName,
                firstName: user.firstName,
                lastName: user.lastName,
            },
        };
    }

    async validateUser(profile: any): Promise<any> {
        // Additional user validation logic can be added here
        // For example, checking if user exists in database, has required roles, etc.
        return profile;
    }


    async loginWithLdap(email: string, password: string) {
        const url = process.env.LDAP_URL || 'ldaps://172.191.52.96:636';
        console.log(`Attempting LDAP login for ${email} at ${url}`);

        const client = ldap.createClient({
            url: url,
            timeout: 5000,
            connectTimeout: 5000,
            tlsOptions: { rejectUnauthorized: false },
        });

        client.on('error', (err) => {
            console.error('LDAP Client Error:', err.message || err);
        });

        try {
            // Strategy 1: Direct Bind (Most reliable for UPN/Azure AD DS)
            const directBindSuccess = await new Promise((resolve) => {
                client.bind(email, password, (err) => {
                    if (err) {
                        console.error(`Direct Bind failed for ${email}: ${err.message}`);
                        resolve(false);
                    } else {
                        console.log(`Direct Bind SUCCESS for ${email}`);
                        resolve(true);
                    }
                });
            });

            if (directBindSuccess) {
                return { access_token: this.jwtService.sign({ sub: email }) };
            }

            // Strategy 2: Admin Search-then-Bind (Fallback)
            console.log(`Strategy 2: Falling back to Admin Search-then-Bind`);
            const adminDn = process.env.LDAP_BIND_DN;
            const adminPassword = process.env.LDAP_BIND_PASSWORD;
            const searchBase = process.env.LDAP_SEARCH_BASE || 'DC=venkat,DC=onmicrosoft,DC=com';

            if (!adminDn || !adminPassword) {
                throw new Error('LDAP Bind failed and no Admin credentials configured for search fallback.');
            }

            // 1. Admin Bind
            await new Promise((resolve, reject) => {
                client.bind(adminDn, adminPassword, (err) => {
                    if (err) return reject(new Error(`Admin bind failed: ${err.message}`));
                    resolve(null);
                });
            });

            // 2. Search
            const userEntry: any = await new Promise((resolve, reject) => {
                const results = [];
                client.search(searchBase, {
                    filter: `(|(userPrincipalName=${email})(mail=${email})(cn=${email}))`,
                    scope: 'sub',
                    attributes: ['dn']
                }, (err, res) => {
                    if (err) return reject(err);
                    res.on('searchEntry', (entry) => results.push(entry.object));
                    res.on('error', (err) => reject(err));
                    res.on('end', () => resolve(results[0]));
                });
            });

            if (!userEntry) {
                throw new Error(`User not found in directory: ${email}`);
            }

            // 3. User Bind
            await new Promise((resolve, reject) => {
                client.bind(userEntry.dn, password, (err) => {
                    if (err) return reject(new Error(`User bind failed: ${err.message}`));
                    resolve(null);
                });
            });

            console.log(`Login successful via Strategy 2 for ${userEntry.dn}`);
            return { access_token: this.jwtService.sign({ sub: email }) };

        } catch (error) {
            console.error('LDAP Login Flow failed:', error.message);
            throw error;
        } finally {
            try { client.unbind(); } catch (e) { client.destroy(); }
        }
    }

    async loginWithAzureAd(email: string, password: string) {
        const result = await this.azureAdService.validateCredentials(email, password);

        // Use generateToken to create standard JWT for our app
        return this.generateToken({
            email: result.email,
            id: result.email, // Use email as ID if no other ID is available
        });
    }
}
