# NestJS SAML SSO API with Azure AD

A production-ready NestJS API that implements SAML 2.0 Single Sign-On authentication with Azure Active Directory and returns JWT tokens for API access.

## Features

- ✅ **SAML 2.0 SSO** with Azure AD
- ✅ **JWT Token Generation** after successful authentication
- ✅ **Protected API Routes** using JWT guards
- ✅ **Swagger Documentation** for easy API testing
- ✅ **TypeScript** for type safety
- ✅ **Session Management** for SAML flow

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Azure AD tenant with Enterprise Application configured for SAML

## Azure AD Configuration

### 1. Create Enterprise Application in Azure AD

1. Go to **Azure Portal** → **Azure Active Directory** → **Enterprise Applications**
2. Click **New Application** → **Create your own application**
3. Name your application and select **Integrate any other application you don't find in the gallery (Non-gallery)**

### 2. Configure SAML Settings

1. In your Enterprise Application, go to **Single sign-on** → Select **SAML**
2. Configure the following:

   **Basic SAML Configuration:**
   - **Identifier (Entity ID)**: `http://localhost:3000`
   - **Reply URL (Assertion Consumer Service URL)**: `http://localhost:3000/auth/saml/callback`
   - **Sign on URL**: `http://localhost:3000/auth/saml/login`

   **Attributes & Claims:**
   - The default claims are sufficient (email, name, etc.)
   - You can add custom claims if needed

3. **Download or Copy:**
   - **App Federation Metadata Url** (recommended) - This is what you'll use in your `.env` file
   - Or manually download the **Certificate (Base64)** and note the **Login URL**

## Installation

1. **Clone or navigate to the project directory:**
   ```bash
   cd /Users/sidd/test-angular/LDAPNEST
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create `.env` file:**
   ```bash
   cp .env.example .env
   ```

4. **Configure environment variables in `.env`:**
   ```env
   # Application Configuration
   PORT=3000
   NODE_ENV=development

   # Session Secret (change this!)
   SESSION_SECRET=your-random-session-secret-here

   # JWT Configuration (change this!)
   JWT_SECRET=your-super-secret-jwt-key-here
   JWT_EXPIRATION=1h

   # SAML Configuration
   SAML_ENTITY_ID=http://localhost:3000
   SAML_CALLBACK_URL=http://localhost:3000/auth/saml/callback

   # Azure AD SAML Configuration
   # Replace <tenant-id> with your actual Azure AD tenant ID
   AZURE_AD_METADATA_URL=https://login.microsoftonline.com/<tenant-id>/federationmetadata/2007-06/federationmetadata.xml
   ```

   > **Important:** Replace `<tenant-id>` with your actual Azure AD tenant ID from the metadata URL you copied.

## Running the Application

### Development Mode
```bash
npm run start:dev
```

### Production Mode
```bash
npm run build
npm run start:prod
```

The application will start on `http://localhost:3000`

## API Endpoints

### Authentication Endpoints

#### 1. LDAP Login (Username/Password)
```
POST /auth/ldap/login
```
Authenticates directly against an LDAP server.

**Request Body:**
```json
{
  "username": "jdoe",
  "password": "password123"
}
```

**Response:** Same as SAML Callback.

#### 2. Initiate SAML Login
```
GET /auth/saml/login
```
Redirects to Azure AD login page for authentication.

#### 3. SAML Callback
```
POST /auth/saml/callback
```
Handles the SAML response from Azure AD and returns a JWT token.

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "user": {
    "id": "user-id",
    "email": "user@domain.com",
    "displayName": "John Doe",
    "firstName": "John",
    "lastName": "Doe"
  }
}
```

#### 3. SAML Metadata
```
GET /auth/saml/metadata
```
Returns SAML metadata XML for Service Provider configuration.

### Protected Endpoints

#### Get User Profile
```
GET /profile
```
**Headers:**
```
Authorization: Bearer <your-jwt-token>
```

**Response:**
```json
{
  "id": "user-id",
  "email": "user@domain.com",
  "displayName": "John Doe",
  "firstName": "John",
  "lastName": "Doe",
  "groups": [],
  "roles": []
}
```

## Testing the API

### Option 1: Using Browser

1. Navigate to `http://localhost:3000/auth/saml/login`
2. You'll be redirected to Azure AD login
3. Enter your credentials
4. After successful authentication, you'll receive a JWT token
5. Copy the `access_token` from the response

### Option 2: Using Swagger UI

1. Open `http://localhost:3000/api` in your browser
2. Use the Swagger interface to test endpoints
3. For protected endpoints, click **Authorize** and enter your JWT token

### Option 3: Using cURL

1. **Get JWT Token** (via browser first, then copy token)

2. **Test Protected Endpoint:**
   ```bash
   curl http://localhost:3000/profile \
     -H "Authorization: Bearer YOUR_JWT_TOKEN_HERE"
   ```

## Project Structure

```
src/
├── auth/
│   ├── guards/
│   │   ├── jwt-auth.guard.ts      # JWT authentication guard
│   │   └── saml-auth.guard.ts     # SAML authentication guard
│   ├── strategies/
│   │   ├── jwt.strategy.ts        # JWT validation strategy
│   │   └── saml.strategy.ts       # SAML authentication strategy
│   ├── auth.controller.ts         # Authentication endpoints
│   ├── auth.module.ts             # Authentication module
│   └── auth.service.ts            # JWT token generation
├── config/
│   └── saml.config.ts             # SAML configuration
├── app.controller.ts              # Application controller
├── app.module.ts                  # Root module
├── app.service.ts                 # Application service
└── main.ts                        # Application bootstrap
```

## Authentication Flow

1. **User** navigates to `/auth/saml/login`
2. **Application** redirects to Azure AD login page
3. **User** authenticates with Azure AD credentials
4. **Azure AD** sends SAML response to `/auth/saml/callback`
5. **Application** validates SAML response and extracts user profile
6. **Application** generates JWT token and returns it to the user
7. **User** uses JWT token to access protected API endpoints

## Security Considerations

- ✅ **SAML 2.0** provides secure authentication
- ✅ **JWT tokens** are signed and validated
- ✅ **Session secrets** should be strong and unique
- ✅ **HTTPS** should be used in production
- ⚠️ **Change default secrets** in `.env` file
- ⚠️ **Enable CORS** only for trusted domains in production

## Troubleshooting

### Issue: "Cannot find module" errors
**Solution:** Run `npm install` to install all dependencies

### Issue: SAML authentication fails
**Solution:** 
- Verify Azure AD configuration matches your `.env` settings
- Check that Entity ID and Reply URL are correctly configured
- Ensure metadata URL is accessible

### Issue: JWT token validation fails
**Solution:** 
- Verify `JWT_SECRET` is the same across all instances
- Check token expiration time
- Ensure `Authorization` header format is `Bearer <token>`

## Production Deployment

1. **Update environment variables:**
   - Change `NODE_ENV` to `production`
   - Update URLs to your production domain
   - Use strong, unique secrets
   - Enable HTTPS

2. **Update Azure AD configuration:**
   - Update Entity ID, Reply URL, and Sign-on URL to production URLs
   - Example: `https://yourdomain.com/auth/saml/callback`

3. **Build and run:**
   ```bash
   npm run build
   npm run start:prod
   ```

## License

MIT

## Support

For issues or questions, please refer to the NestJS documentation:
- [NestJS Documentation](https://docs.nestjs.com)
- [Passport SAML](https://github.com/node-saml/passport-saml)
