# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |

## Security Features

### 1. Input Validation
- File type validation (MIME type + extension)
- File size limits (50MB max)
- File name sanitization
- Path traversal prevention
- Suspicious header detection

### 2. Rate Limiting
- Global rate limiting: 100 requests/minute
- Conversion rate limiting: 10 conversions/15 minutes
- IP-based tracking

### 3. Security Headers
- Content Security Policy (CSP)
- HTTP Strict Transport Security (HSTS)
- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY
- X-XSS-Protection: 1; mode=block
- Referrer-Policy: strict-origin-when-cross-origin

### 4. File Management
- Automatic file cleanup (1 hour)
- Secure temporary storage
- Download ID-based access
- Limited download attempts (5 per file)

### 5. Logging & Monitoring
- Comprehensive error logging
- Security violation tracking
- Request monitoring
- Performance metrics

## Reporting a Vulnerability

If you discover a security vulnerability in PDFMaster, please report it responsibly:

1. **DO NOT** create a public GitHub issue
2. Email us directly at: security@pdfmaster.com
3. Include detailed information about the vulnerability
4. Allow up to 48 hours for initial response

### What to Include

- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if available)

## Security Best Practices for Deployment

### 1. Environment Configuration
```bash
# Use strong secrets
JWT_SECRET=your-super-secret-256-bit-key
SESSION_SECRET=another-strong-secret-key

# Enable production mode
NODE_ENV=production

# Configure proper origins
FRONTEND_URL=https://yourdomain.com
```

### 2. HTTPS Configuration
- Use TLS 1.2 or higher
- Configure HSTS headers
- Use secure cookies
- Implement certificate pinning

### 3. Server Security
- Keep Node.js and dependencies updated
- Use a reverse proxy (nginx/Apache)
- Configure firewall rules
- Disable unnecessary services

### 4. Monitoring
- Set up log monitoring
- Configure error alerting
- Monitor file system usage
- Track unusual activity patterns

## Dependencies Security

We use the following security-focused dependencies:

- `helmet` - Security headers
- `cors` - Cross-origin resource sharing
- `rate-limiter-flexible` - Rate limiting
- `multer` - Secure file uploads
- `winston` - Security logging

### Regular Security Tasks

1. **Weekly**: Update dependencies
2. **Monthly**: Security audit with `npm audit`
3. **Quarterly**: Penetration testing
4. **Annually**: Security policy review

## Incident Response

In case of a security incident:

1. Immediately isolate affected systems
2. Preserve evidence and logs
3. Notify security team
4. Document incident timeline
5. Implement fixes and monitor

## Compliance

PDFMaster implements security measures to comply with:

- GDPR data protection requirements
- SOC 2 Type II standards
- Industry best practices for web applications

## Security Updates

Security updates will be:
- Released immediately for critical vulnerabilities
- Communicated via security advisories
- Backward compatible when possible
- Documented in CHANGELOG.md

---

Last updated: January 2025