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
                groups: user.groups,
                roles: user.roles,
                currentRole: user.currentRole,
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
                // Strategy 1 succeeded: Fetch user attributes
                const profile = await this.fetchLdapUserProfile(client, email);
                return this.generateToken(profile);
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
                    attributes: ['dn', 'displayName', 'givenName', 'sn', 'mail', 'memberOf']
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
            const profile = this.mapLdapToProfile(userEntry);
            return this.generateToken(profile);

        } catch (error) {
            console.error('LDAP Login Flow failed:', error.message);
            throw error;
        } finally {
            try { client.unbind(); } catch (e) { client.destroy(); }
        }
    }

    private async fetchLdapUserProfile(client: ldap.Client, email: string): Promise<any> {
        const searchBase = 'DC=venkat,DC=onmicrosoft,DC=com';
        console.log(`Searching for profile: ${email} in ${searchBase}`);

        return new Promise((resolve, reject) => {
            const results = [];
            client.search(searchBase, {
                filter: `(|(userPrincipalName=${email})(mail=${email})(cn=${email}))`,
                scope: 'sub',
                attributes: ['dn', 'displayName', 'givenName', 'sn', 'mail', 'memberOf']
            }, (err, res) => {
                if (err) return reject(err);
                res.on('searchEntry', (entry) => {
                    if (entry && entry.object) {
                        results.push(entry.object);
                    }
                });
                res.on('error', (err) => reject(err));
                res.on('end', () => {
                    if (results.length === 0) {
                        console.warn(`Profile search returned 0 results for ${email}. Using minimal profile.`);
                        return resolve({
                            id: email,
                            email: email,
                            groups: [],
                            roles: ['User'],
                            currentRole: 'User'
                        });
                    }
                    resolve(this.mapLdapToProfile(results[0]));
                });
            });
        });
    }

    private mapLdapToProfile(user: any): any {
        if (!user) {
            return { email: 'unknown', groups: [], roles: ['User'], currentRole: 'User' };
        }

        const groups = this.parseMemberOf(user.memberOf);
        const roles = this.mapGroupsToRoles(groups);

        return {
            id: user.mail || user.userPrincipalName || user.cn || user.dn,
            email: user.mail || user.userPrincipalName,
            displayName: user.displayName || user.cn,
            firstName: user.givenName,
            lastName: user.sn,
            groups: groups,
            roles: roles,
            currentRole: roles.length > 0 ? roles[0] : 'User',
        };
    }

    private parseMemberOf(memberOf: any): string[] {
        if (!memberOf) return [];
        const groups = Array.isArray(memberOf) ? memberOf : [memberOf];
        return groups.map(groupDn => {
            const match = groupDn.match(/CN=([^,]+)/);
            return match ? match[1] : groupDn;
        });
    }

    private mapGroupsToRoles(groups: string[]): string[] {
        const roleMap: { [key: string]: string } = {
            'AAD DC Administrators': 'Admin',
            'Domain Admins': 'Admin',
            'Enterprise Admins': 'Admin',
            // Add more mappings as needed
        };

        const roles = groups
            .map(group => roleMap[group])
            .filter(role => !!role);

        // Deduplicate and ensure at least 'User' role
        const uniqueRoles = Array.from(new Set(roles));
        if (uniqueRoles.length === 0) uniqueRoles.push('User');
        return uniqueRoles;
    }

    async loginWithAzureAd(email: string, password: string) {
        const result = await this.azureAdService.validateCredentials(email, password);
        return this.generateToken({
            email: result.email,
            id: result.email,
            groups: [],
            roles: ['User'],
            currentRole: 'User'
        });
    }
}
