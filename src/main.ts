import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import session from 'express-session';
import passport from 'passport';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

    // Enable CORS
    app.enableCors({
        origin: true,
        credentials: true,
    });

    // Global validation pipe
    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            transform: true,
            forbidNonWhitelisted: true,
        }),
    );

    // Session configuration (required for SAML)
    app.use(
        session({
            secret: process.env.SESSION_SECRET || 'your-session-secret-change-this',
            resave: false,
            saveUninitialized: false,
            cookie: {
                maxAge: 3600000, // 1 hour
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
            },
        }),
    );

    // Initialize Passport
    app.use(passport.initialize());
    app.use(passport.session());

    // Passport serialization (required for session support)
    passport.serializeUser((user: any, done) => {
        done(null, user);
    });

    passport.deserializeUser((user: any, done) => {
        done(null, user);
    });

    // Swagger documentation
    const config = new DocumentBuilder()
        .setTitle('NestJS SAML SSO API')
        .setDescription('API with Azure AD SAML authentication')
        .setVersion('1.0')
        .addBearerAuth()
        .addTag('Authentication')
        .addTag('Application')
        .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api', app, document);

    const port = process.env.PORT || 3000;
    await app.listen(port);

    console.log(`🚀 Application is running on: http://localhost:${port}`);
    console.log(`📚 Swagger documentation: http://localhost:${port}/api`);
    console.log(`🔐 SAML Login: http://localhost:${port}/auth/saml/login`);
}

bootstrap();
