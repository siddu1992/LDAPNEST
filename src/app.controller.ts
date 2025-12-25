import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { Request } from 'express';
import { AppService } from './app.service';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Application')
@Controller()
export class AppController {
    constructor(private readonly appService: AppService) { }

    @Get()
    @ApiOperation({ summary: 'Health check endpoint' })
    @ApiResponse({ status: 200, description: 'Returns API status' })
    getHello(): string {
        return this.appService.getHello();
    }

    @Get('profile')
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Get authenticated user profile' })
    @ApiResponse({
        status: 200,
        description: 'Returns authenticated user information',
        schema: {
            type: 'object',
            properties: {
                id: { type: 'string' },
                email: { type: 'string' },
                displayName: { type: 'string' },
                firstName: { type: 'string' },
                lastName: { type: 'string' },
                groups: { type: 'array', items: { type: 'string' } },
                roles: { type: 'array', items: { type: 'string' } },
            },
        },
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    getProfile(@Req() req: Request) {
        return req.user;
    }
}
