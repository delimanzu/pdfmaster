const express = require('express');
const multer = require('multer');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const path = require('path');
const fs = require('fs');
const { RateLimiterMemory } = require('rate-limiter-flexible');
const cron = require('node-cron');
const winston = require('winston');
require('dotenv').config();

// Import conversion services
const PDFService = require('./services/pdfService');
const ConversionService = require('./services/conversionService');
const FileService = require('./services/fileService');

const app = express();
const PORT = process.env.PORT || 3000;
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE) || (50 * 1024 * 1024);
const MAX_FILES = parseInt(process.env.MAX_FILES_PER_REQUEST) || 10;

// Logger configuration
const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
    ),
    defaultMeta: { service: 'pdfmaster' },
    transports: [
        new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
        new winston.transports.File({ filename: 'logs/combined.log' }),
        new winston.transports.Console({
            format: winston.format.simple()
        })
    ]
});

// Rate limiting
const rateLimiter = new RateLimiterMemory({
    keyPrefix: 'convert',
    points: 10, // Number of conversions
    duration: 900, // Per 15 minutes
});

const globalRateLimiter = new RateLimiterMemory({
    keyPrefix: 'global',
    points: 100, // Number of requests
    duration: 60, // Per minute
});

// Middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://www.googletagmanager.com", "https://pagead2.googlesyndication.com", "https://www.google-analytics.com"],
            imgSrc: ["'self'", "data:", "https:", "https://www.google-analytics.com"],
            fontSrc: ["'self'", "https://cdnjs.cloudflare.com"],
            connectSrc: ["'self'", "https://www.google-analytics.com"],
            frameSrc: ["'none'"],
            objectSrc: ["'none'"],
            upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
        }
    },
    hsts: {
        maxAge: 31536000, // 1 year
        includeSubDomains: true,
        preload: true
    },
    noSniff: true,
    frameguard: { action: 'deny' },
    xssFilter: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    permittedCrossDomainPolicies: false,
    hidePoweredBy: true
}));

// Advanced compression with configuration
app.use(compression({
    level: 6, // Compression level (1-9)
    threshold: 1024, // Only compress files larger than 1KB
    filter: (req, res) => {
        // Don't compress already-compressed files
        if (req.headers['x-no-compression']) {
            return false;
        }
        return compression.filter(req, res);
    }
}));
app.use(cors({
    origin: process.env.FRONTEND_URL || '*',
    credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files with caching
app.use(express.static(path.join(__dirname, 'public'), {
    maxAge: '1d', // Cache static files for 1 day
    etag: true,
    lastModified: true
}));

// Cache headers middleware for specific file types
app.use((req, res, next) => {
    // Cache CSS and JS files for 7 days
    if (req.url.match(/\.(css|js)$/)) {
        res.setHeader('Cache-Control', 'public, max-age=604800'); // 7 days
    }
    // Cache images for 30 days
    else if (req.url.match(/\.(jpg|jpeg|png|gif|ico|svg|webp)$/)) {
        res.setHeader('Cache-Control', 'public, max-age=2592000'); // 30 days
    }
    // Cache fonts for 1 year
    else if (req.url.match(/\.(woff|woff2|ttf|eot)$/)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000'); // 1 year
    }
    // No cache for HTML and API responses
    else if (req.url.match(/\.(html|htm)$/) || req.url.startsWith('/api/')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
    }
    next();
});

// Create necessary directories
const directories = ['uploads', 'converted', 'logs'];
directories.forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// Multer configuration for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.ms-powerpoint',
        'image/jpeg',
        'image/jpg',
        'image/png',
        'text/plain'
    ];
    
    const allowedExtensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.jpg', '.jpeg', '.png', '.txt'];
    const fileExtension = path.extname(file.originalname).toLowerCase();
    
    // Check both MIME type and file extension
    if (allowedTypes.includes(file.mimetype) && allowedExtensions.includes(fileExtension)) {
        // Additional security check for file size
        if (file.size > MAX_FILE_SIZE) {
            cb(new Error('File too large'), false);
            return;
        }
        
        // Check for suspicious file names
        if (file.originalname.includes('..') || file.originalname.includes('/') || file.originalname.includes('\\')) {
            cb(new Error('Invalid file name'), false);
            return;
        }
        
        cb(null, true);
    } else {
        cb(new Error('Unsupported file type or extension'), false);
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: MAX_FILE_SIZE,
        files: MAX_FILES
    },
    fileFilter: fileFilter
});

// Rate limiting middleware
const rateLimitMiddleware = async (req, res, next) => {
    try {
        const clientIP = req.ip || req.connection.remoteAddress;
        
        // Global rate limit
        await globalRateLimiter.consume(clientIP);
        
        // Conversion specific rate limit for conversion endpoints
        if (req.path.includes('/convert') || req.path.includes('/merge') || req.path.includes('/compress')) {
            await rateLimiter.consume(clientIP);
        }
        
        next();
    } catch (rateLimiterRes) {
        const secs = Math.round(rateLimiterRes.msBeforeNext / 1000) || 1;
        res.set('Retry-After', String(secs));
        res.status(429).json({
            error: 'Too Many Requests',
            message: `Rate limit exceeded. Try again in ${secs} seconds.`,
            retryAfter: secs
        });
    }
};

app.use(rateLimitMiddleware);

// Initialize services
const pdfService = new PDFService();
const conversionService = new ConversionService();
const fileService = new FileService();

// API Routes
// Static files and routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// SEO files
app.get('/sitemap.xml', (req, res) => {
    res.type('application/xml');
    res.sendFile(path.join(__dirname, 'sitemap.xml'));
});

app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.sendFile(path.join(__dirname, 'robots.txt'));
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});

// PDF to Word conversion
app.post('/api/convert/pdf-to-word', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        logger.info(`PDF to Word conversion started: ${req.file.filename}`);
        
        const outputPath = await conversionService.pdfToWord(req.file.path);
        const downloadId = fileService.generateDownloadId();
        
        // Store file info for download
        fileService.storeConvertedFile(downloadId, {
            path: outputPath,
            originalName: req.file.originalname,
            type: 'docx',
            createdAt: new Date()
        });

        // Track conversion for analytics
        logger.info(`Conversion completed: PDF to Word - ${req.file.filename}`);
        
        res.json({
            success: true,
            downloadId: downloadId,
            filename: path.basename(outputPath),
            message: 'PDF successfully converted to Word'
        });
        
        // Clean up original file
        fileService.scheduleFileCleanup(req.file.path);
        
    } catch (error) {
        logger.error('PDF to Word conversion error:', error);
        res.status(500).json({
            error: 'Conversion failed',
            message: 'Unable to convert PDF to Word. Please try again.'
        });
        
        // Clean up on error
        if (req.file && req.file.path) {
            fileService.scheduleFileCleanup(req.file.path);
        }
    }
});

// PDF to Excel conversion
app.post('/api/convert/pdf-to-excel', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        logger.info(`PDF to Excel conversion started: ${req.file.filename}`);
        
        const outputPath = await conversionService.pdfToExcel(req.file.path);
        const downloadId = fileService.generateDownloadId();
        
        fileService.storeConvertedFile(downloadId, {
            path: outputPath,
            originalName: req.file.originalname,
            type: 'xlsx',
            createdAt: new Date()
        });

        logger.info(`Conversion completed: PDF to Excel - ${req.file.filename}`);
        
        res.json({
            success: true,
            downloadId: downloadId,
            filename: path.basename(outputPath),
            message: 'PDF successfully converted to Excel'
        });
        
        fileService.scheduleFileCleanup(req.file.path);
        
    } catch (error) {
        logger.error('PDF to Excel conversion error:', error);
        res.status(500).json({
            error: 'Conversion failed',
            message: 'Unable to convert PDF to Excel. Please try again.'
        });
        
        if (req.file && req.file.path) {
            fileService.scheduleFileCleanup(req.file.path);
        }
    }
});

// PDF to Images conversion
app.post('/api/convert/pdf-to-images', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        logger.info(`PDF to Images conversion started: ${req.file.filename}`);
        
        const outputPaths = await conversionService.pdfToImages(req.file.path);
        const downloadId = fileService.generateDownloadId();
        
        // Create ZIP file for multiple images
        const zipPath = await fileService.createZip(outputPaths, `images-${Date.now()}.zip`);
        
        fileService.storeConvertedFile(downloadId, {
            path: zipPath,
            originalName: req.file.originalname,
            type: 'zip',
            createdAt: new Date()
        });

        logger.info(`Conversion completed: PDF to Images - ${req.file.filename}`);
        
        res.json({
            success: true,
            downloadId: downloadId,
            filename: path.basename(zipPath),
            imageCount: outputPaths.length,
            message: 'PDF successfully converted to images'
        });
        
        fileService.scheduleFileCleanup(req.file.path);
        
    } catch (error) {
        logger.error('PDF to Images conversion error:', error);
        res.status(500).json({
            error: 'Conversion failed',
            message: 'Unable to convert PDF to images. Please try again.'
        });
        
        if (req.file && req.file.path) {
            fileService.scheduleFileCleanup(req.file.path);
        }
    }
});

// Word to PDF conversion
app.post('/api/convert/word-to-pdf', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        logger.info(`Word to PDF conversion started: ${req.file.filename}`);
        
        const outputPath = await conversionService.wordToPdf(req.file.path);
        const downloadId = fileService.generateDownloadId();
        
        fileService.storeConvertedFile(downloadId, {
            path: outputPath,
            originalName: req.file.originalname,
            type: 'pdf',
            createdAt: new Date()
        });

        logger.info(`Conversion completed: Word to PDF - ${req.file.filename}`);
        
        res.json({
            success: true,
            downloadId: downloadId,
            filename: path.basename(outputPath),
            message: 'Word document successfully converted to PDF'
        });
        
        fileService.scheduleFileCleanup(req.file.path);
        
    } catch (error) {
        logger.error('Word to PDF conversion error:', error);
        res.status(500).json({
            error: 'Conversion failed',
            message: 'Unable to convert Word to PDF. Please try again.'
        });
        
        if (req.file && req.file.path) {
            fileService.scheduleFileCleanup(req.file.path);
        }
    }
});

// Images to PDF conversion
app.post('/api/convert/images-to-pdf', upload.array('files', 10), async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ error: 'No files uploaded' });
        }

        logger.info(`Images to PDF conversion started: ${req.files.length} files`);
        
        const imagePaths = req.files.map(file => file.path);
        const outputPath = await conversionService.imagesToPdf(imagePaths);
        const downloadId = fileService.generateDownloadId();
        
        fileService.storeConvertedFile(downloadId, {
            path: outputPath,
            originalName: 'combined-images.pdf',
            type: 'pdf',
            createdAt: new Date()
        });

        logger.info(`Conversion completed: Images to PDF - ${req.files.length} images`);
        
        res.json({
            success: true,
            downloadId: downloadId,
            filename: path.basename(outputPath),
            imageCount: req.files.length,
            message: 'Images successfully converted to PDF'
        });
        
        // Clean up uploaded images
        imagePaths.forEach(path => fileService.scheduleFileCleanup(path));
        
    } catch (error) {
        logger.error('Images to PDF conversion error:', error);
        res.status(500).json({
            error: 'Conversion failed',
            message: 'Unable to convert images to PDF. Please try again.'
        });
        
        if (req.files) {
            req.files.forEach(file => fileService.scheduleFileCleanup(file.path));
        }
    }
});

// Merge PDFs
app.post('/api/merge-pdf', upload.array('files', 10), async (req, res) => {
    try {
        if (!req.files || req.files.length < 2) {
            return res.status(400).json({ error: 'At least 2 PDF files required for merging' });
        }

        logger.info(`PDF merge started: ${req.files.length} files`);
        
        const pdfPaths = req.files.map(file => file.path);
        const outputPath = await pdfService.mergePdfs(pdfPaths);
        const downloadId = fileService.generateDownloadId();
        
        fileService.storeConvertedFile(downloadId, {
            path: outputPath,
            originalName: 'merged-document.pdf',
            type: 'pdf',
            createdAt: new Date()
        });

        logger.info(`PDF merge completed: ${req.files.length} files merged`);
        
        res.json({
            success: true,
            downloadId: downloadId,
            filename: path.basename(outputPath),
            mergedFiles: req.files.length,
            message: 'PDFs successfully merged'
        });
        
        // Clean up uploaded files
        pdfPaths.forEach(path => fileService.scheduleFileCleanup(path));
        
    } catch (error) {
        logger.error('PDF merge error:', error);
        res.status(500).json({
            error: 'Merge failed',
            message: 'Unable to merge PDF files. Please try again.'
        });
        
        if (req.files) {
            req.files.forEach(file => fileService.scheduleFileCleanup(file.path));
        }
    }
});

// Compress PDF
app.post('/api/compress-pdf', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        logger.info(`PDF compression started: ${req.file.filename}`);
        
        const originalSize = req.file.size;
        const outputPath = await pdfService.compressPdf(req.file.path);
        const downloadId = fileService.generateDownloadId();
        
        const compressedSize = fs.statSync(outputPath).size;
        const compressionRatio = Math.round((1 - compressedSize / originalSize) * 100);
        
        fileService.storeConvertedFile(downloadId, {
            path: outputPath,
            originalName: req.file.originalname,
            type: 'pdf',
            createdAt: new Date()
        });

        logger.info(`PDF compression completed: ${req.file.filename}, ${compressionRatio}% reduction`);
        
        res.json({
            success: true,
            downloadId: downloadId,
            filename: path.basename(outputPath),
            originalSize: originalSize,
            compressedSize: compressedSize,
            compressionRatio: compressionRatio,
            message: `PDF compressed by ${compressionRatio}%`
        });
        
        fileService.scheduleFileCleanup(req.file.path);
        
    } catch (error) {
        logger.error('PDF compression error:', error);
        res.status(500).json({
            error: 'Compression failed',
            message: 'Unable to compress PDF. Please try again.'
        });
        
        if (req.file && req.file.path) {
            fileService.scheduleFileCleanup(req.file.path);
        }
    }
});

// Download endpoint
app.get('/api/download/:downloadId', async (req, res) => {
    try {
        const { downloadId } = req.params;
        const fileInfo = fileService.getConvertedFile(downloadId);
        
        if (!fileInfo) {
            return res.status(404).json({ error: 'File not found or expired' });
        }
        
        if (!fs.existsSync(fileInfo.path)) {
            fileService.removeConvertedFile(downloadId);
            return res.status(404).json({ error: 'File has been deleted' });
        }
        
        logger.info(`File download: ${fileInfo.originalName}`);
        
        res.download(fileInfo.path, fileInfo.originalName, (err) => {
            if (err) {
                logger.error('Download error:', err);
                res.status(500).json({ error: 'Download failed' });
            }
        });
        
    } catch (error) {
        logger.error('Download endpoint error:', error);
        res.status(500).json({ error: 'Download failed' });
    }
});

// Analytics endpoint for tracking conversions
app.post('/api/analytics/track', (req, res) => {
    try {
        const { event, fromFormat, toFormat, fileCount } = req.body;
        
        logger.info('Analytics event:', {
            event,
            fromFormat,
            toFormat,
            fileCount,
            timestamp: new Date().toISOString(),
            ip: req.ip
        });
        
        res.json({ success: true });
    } catch (error) {
        logger.error('Analytics tracking error:', error);
        res.status(500).json({ error: 'Tracking failed' });
    }
});

// Input validation middleware
const validateInput = (req, res, next) => {
    // Sanitize file names and prevent path traversal
    if (req.files) {
        req.files.forEach(file => {
            file.originalname = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
        });
    } else if (req.file) {
        req.file.originalname = req.file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    }
    
    // Check for suspicious headers
    const suspiciousHeaders = ['x-forwarded-for', 'x-real-ip', 'x-originating-ip'];
    for (const header of suspiciousHeaders) {
        if (req.headers[header] && req.headers[header].includes('..')) {
            return res.status(400).json({ error: 'Invalid request headers' });
        }
    }
    
    next();
};

// Apply input validation to all upload endpoints
app.use('/api', validateInput);

// Error handling middleware
app.use((error, req, res, next) => {
    // Log security-related errors with more detail
    if (error.message.includes('Invalid') || error.message.includes('Unsupported')) {
        logger.warn('Security violation attempt:', {
            error: error.message,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            timestamp: new Date().toISOString()
        });
    } else {
        logger.error('Unhandled error:', error);
    }
    
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                error: 'File too large',
                message: `Maximum file size is ${MAX_FILE_SIZE / (1024 * 1024)}MB`
            });
        }
        if (error.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({
                error: 'Too many files',
                message: `Maximum ${MAX_FILES} files allowed`
            });
        }
        if (error.code === 'LIMIT_UNEXPECTED_FILE') {
            return res.status(400).json({
                error: 'Unexpected file field',
                message: 'Invalid file upload format'
            });
        }
    }
    
    // Don't expose internal error details in production
    const message = process.env.NODE_ENV === 'production' 
        ? 'Something went wrong. Please try again.' 
        : error.message;
    
    res.status(500).json({
        error: 'Internal server error',
        message: message
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Not found',
        message: 'The requested resource was not found'
    });
});

// Cleanup job - runs every hour
cron.schedule('0 * * * *', () => {
    logger.info('Running file cleanup job');
    fileService.cleanupExpiredFiles();
});

// Cleanup job for logs - runs daily at midnight
cron.schedule('0 0 * * *', () => {
    logger.info('Running log cleanup job');
    fileService.cleanupOldLogs();
});

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down gracefully');
    process.exit(0);
});

process.on('SIGINT', () => {
    logger.info('SIGINT received, shutting down gracefully');
    process.exit(0);
});

app.listen(PORT, () => {
    logger.info(`PDFMaster server running on port ${PORT}`);
    logger.info('Environment:', process.env.NODE_ENV || 'development');
});