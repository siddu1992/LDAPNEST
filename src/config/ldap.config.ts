import { registerAs } from '@nestjs/config';

export default registerAs('ldap', () => ({
    server: {
        url: process.env.LDAP_URL || 'ldap://localhost:1389',
        bindDn: process.env.LDAP_BIND_DN || 'cn=admin,dc=example,dc=org',
        bindCredentials: process.env.LDAP_BIND_PASSWORD || 'adminpassword',
        searchBase: process.env.LDAP_SEARCH_BASE || 'dc=example,dc=org',
        searchFilter: process.env.LDAP_SEARCH_FILTER || '(uid={{username}})',
        groupSearchBase: process.env.LDAP_GROUP_SEARCH_BASE || 'ou=groups,dc=example,dc=org',
        groupSearchFilter: process.env.LDAP_GROUP_SEARCH_FILTER || '(memberUid={{dn}})',
        tlsOptions: {
            rejectUnauthorized: false,
        },
    },
}));
