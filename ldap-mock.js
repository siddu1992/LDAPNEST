const ldap = require('ldapjs');

const server = ldap.createServer();

server.bind('cn=admin,dc=example,dc=org', (req, res, next) => {
    console.log(`Bind request for admin: ${req.dn.toString()}`);
    if (req.dn.toString() !== 'cn=admin,dc=example,dc=org' || req.credentials !== 'adminpassword') {
        console.log('Admin bind failed: invalid credentials');
        return next(new ldap.InvalidCredentialsError());
    }
    console.log('Admin bind successful');
    res.end();
    return next();
});

// Mock user bind (for direct login)
server.bind('mail=tesla@example.com,dc=example,dc=org', (req, res, next) => {
    console.log(`Bind request for user: ${req.dn.toString()}`);
    if (req.credentials !== 'password') {
        console.log('User bind failed: invalid credentials');
        return next(new ldap.InvalidCredentialsError());
    }
    console.log('User bind successful');
    res.end();
    return next();
});

server.search('dc=example,dc=org', (req, res, next) => {
    const dn = 'mail=tesla@example.com,dc=example,dc=org';
    if (req.filter.matches({
        mail: 'tesla@example.com',
        uid: 'tesla'
    })) {
        res.send({
            dn: dn,
            attributes: {
                uid: 'tesla',
                mail: 'tesla@example.com',
                givenName: 'Nikola',
                sn: 'Tesla',
                displayName: 'Nikola Tesla',
                cn: 'Nikola Tesla',
                objectClass: ['top', 'person', 'organizationalPerson', 'inetOrgPerson']
            }
        });
    }
    res.end();
    return next();
});

const PORT = 1389;
server.listen(PORT, '127.0.0.1', () => {
    console.log(`LDAP server listening at: ${server.url}`);
    console.log('Available users:');
    console.log('  - DN: mail=tesla@example.com,dc=example,dc=org, Password: password');
    console.log('  - Admin DN: cn=admin,dc=example,dc=org, Password: adminpassword');
});
