import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import Strategy from 'passport-ldapauth';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class LdapStrategy extends PassportStrategy(Strategy, 'ldap') {
    constructor(private configService: ConfigService) {
        const ldapConfig = configService.get('ldap.server');
        console.log('Initializing LdapStrategy with config:', {
            url: ldapConfig?.url,
            bindDn: ldapConfig?.bindDn,
            searchBase: ldapConfig?.searchBase,
            searchFilter: ldapConfig?.searchFilter
        });
        super({
            server: ldapConfig,
        });
    }

    async validate(user: any): Promise<any> {
        // user object contains LDAP attributes
        return {
            id: user.uid || user.sAMAccountName || user.cn,
            email: user.mail || user.email,
            firstName: user.givenName,
            lastName: user.sn,
            displayName: user.displayName || user.cn,
            groups: user.groups || [], // Depends on group search config
            roles: [],
        };
    }
}
