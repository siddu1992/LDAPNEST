import { Injectable, UnauthorizedException, ServiceUnavailableException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class LdapAuthGuard extends AuthGuard('ldap') {
    handleRequest(err, user, info, context) {
        if (err || !user) {
            const errorMessage = err?.message || info?.message || 'LDAP Authentication failed';
            console.error('[DEBUG] LdapAuthGuard Error:', err);
            console.error('[DEBUG] LdapAuthGuard Info:', info);

            // If it's a connection error, give a specific message
            if (err?.code === 'ENOTFOUND' || err?.code === 'ECONNREFUSED' || err?.code === 'ETIMEDOUT') {
                throw new ServiceUnavailableException(`LDAP Server connection failed: ${err.message}`);
            }

            throw err || new UnauthorizedException(errorMessage);
        }
        return user;
    }
}
