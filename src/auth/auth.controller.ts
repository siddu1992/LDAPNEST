import { Controller, Get, Post, Req, Res, UseGuards, HttpStatus, Body } from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { SamlAuthGuard } from './guards/saml-auth.guard';
import { SamlStrategy } from './strategies/saml.strategy';
import { LdapAuthGuard } from './guards/ldap-auth.guard';
import { LoginDto } from './dto/login.dto';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
    constructor(
        private authService: AuthService,
        private samlStrategy: SamlStrategy
    ) { }

    @Post('ldap/login')
    @ApiOperation({ summary: 'Login with LDAP username and password' })
    @ApiBody({ type: LoginDto })
    @ApiResponse({
        status: 200,
        description: 'Returns JWT token after successful LDAP authentication',
        schema: {
            type: 'object',
            properties: {
                access_token: { type: 'string' },
                token_type: { type: 'string' },
                expires_in: { type: 'number' },
                user: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' },
                        email: { type: 'string' },
                        displayName: { type: 'string' },
                        firstName: { type: 'string' },
                        lastName: { type: 'string' },
                        groups: { type: 'array', items: { type: 'string' } },
                        roles: { type: 'array', items: { type: 'string' } },
                        currentRole: { type: 'string' },
                    },
                },
            },
        },
    })
    async ldapLogin(@Body() loginDto: LoginDto, @Res() res: Response) {
        try {
            const result = await this.authService.loginWithLdap(loginDto.username, loginDto.password);
            return res.status(HttpStatus.OK).json(result);
        } catch (error) {
            return res.status(HttpStatus.UNAUTHORIZED).json({
                statusCode: HttpStatus.UNAUTHORIZED,
                message: 'LDAP Authentication failed',
                error: error.message,
            });
        }
    }

    @Get('saml/login')
    @UseGuards(SamlAuthGuard)
    @ApiOperation({ summary: 'Initiate SAML SSO login' })
    @ApiResponse({ status: 302, description: 'Redirects to Azure AD login page' })
    async login() {
        // This route will redirect to Azure AD
        // The actual redirect is handled by the SamlAuthGuard
    }

    @Post('saml/callback')
    @UseGuards(SamlAuthGuard)
    @ApiOperation({ summary: 'SAML callback endpoint' })
    @ApiResponse({
        status: 200,
        description: 'Returns JWT token after successful SAML authentication',
        schema: {
            type: 'object',
            properties: {
                access_token: { type: 'string' },
                token_type: { type: 'string' },
                expires_in: { type: 'number' },
                user: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' },
                        email: { type: 'string' },
                        displayName: { type: 'string' },
                        firstName: { type: 'string' },
                        lastName: { type: 'string' },
                    },
                },
            },
        },
    })
    async callback(@Req() req: Request, @Res() res: Response) {
        try {
            // User profile is attached to request by SAML strategy
            const user = req.user;

            // Validate user (optional additional checks)
            await this.authService.validateUser(user);

            // Generate JWT token
            const tokenResponse = await this.authService.generateToken(user);

            // Return token response
            return res.status(HttpStatus.OK).json(tokenResponse);
        } catch (error) {
            return res.status(HttpStatus.UNAUTHORIZED).json({
                statusCode: HttpStatus.UNAUTHORIZED,
                message: 'Authentication failed',
                error: error.message,
            });
        }
    }

    @Get('saml/metadata')
    @ApiOperation({ summary: 'Get SAML metadata' })
    @ApiResponse({ status: 200, description: 'Returns SAML metadata XML' })
    async metadata(@Req() req: Request, @Res() res: Response) {
        const metadata = this.samlStrategy.generateMetadata();
        if (!metadata) {
            return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
                message: 'Failed to generate SAML metadata',
            });
        }
        res.type('application/xml');
        res.status(HttpStatus.OK).send(metadata);
    }

    @Post('azure/login')
    @ApiOperation({ summary: 'DEPRECATED: Login with Azure AD email and password (ROPC). Use /auth/saml/login for standard SSO.' })
    @ApiBody({ type: LoginDto })
    @ApiResponse({
        status: 200,
        description: 'Returns JWT token after successful Azure AD authentication',
        schema: {
            type: 'object',
            properties: {
                access_token: { type: 'string' },
                token_type: { type: 'string' },
                expires_in: { type: 'number' },
                user: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' },
                        email: { type: 'string' },
                        displayName: { type: 'string' },
                        firstName: { type: 'string' },
                        lastName: { type: 'string' },
                    },
                },
            },
        },
    })
    async azureLogin(@Body() loginDto: LoginDto, @Res() res: Response) {
        console.warn('⚠️  Non-standard ROPC login (/auth/azure/login) called. Consider using SAML SSO.');
        try {
            const tokenResponse = await this.authService.loginWithAzureAd(loginDto.username, loginDto.password);
            return res.status(HttpStatus.OK).json(tokenResponse);
        } catch (error) {
            return res.status(HttpStatus.UNAUTHORIZED).json({
                statusCode: HttpStatus.UNAUTHORIZED,
                message: 'Azure AD Authentication failed',
                error: error.message,
            });
        }
    }

}
