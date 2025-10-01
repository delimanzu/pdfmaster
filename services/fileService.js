const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const crypto = require('crypto');

class FileService {
    constructor() {
        this.convertedFiles = new Map(); // In-memory store for demo
        this.maxFileAge = 60 * 60 * 1000; // 1 hour in milliseconds
        this.maxLogAge = 7 * 24 * 60 * 60 * 1000; // 7 days
        
        // In production, use Redis or database for file tracking
        this.initializeCleanupSchedule();
    }

    /**
     * Generate unique download ID
     * @returns {string} - Unique download ID
     */
    generateDownloadId() {
        return crypto.randomBytes(16).toString('hex');
    }

    /**
     * Store converted file information
     * @param {string} downloadId - Download ID
     * @param {Object} fileInfo - File information
     */
    storeConvertedFile(downloadId, fileInfo) {
        this.convertedFiles.set(downloadId, {
            ...fileInfo,
            createdAt: new Date(),
            downloads: 0,
            maxDownloads: 5 // Limit downloads per file
        });
        
        // Auto-cleanup after maxFileAge
        setTimeout(() => {
            this.removeConvertedFile(downloadId);
        }, this.maxFileAge);
    }

    /**
     * Get converted file information
     * @param {string} downloadId - Download ID
     * @returns {Object|null} - File information or null if not found
     */
    getConvertedFile(downloadId) {
        const fileInfo = this.convertedFiles.get(downloadId);
        
        if (!fileInfo) {
            return null;
        }
        
        // Check if file has expired
        const now = new Date();
        const age = now - fileInfo.createdAt;
        
        if (age > this.maxFileAge) {
            this.removeConvertedFile(downloadId);
            return null;
        }
        
        // Check download limit
        if (fileInfo.downloads >= fileInfo.maxDownloads) {
            this.removeConvertedFile(downloadId);
            return null;
        }
        
        // Increment download counter
        fileInfo.downloads++;
        
        return fileInfo;
    }

    /**
     * Remove converted file from tracking and delete from disk
     * @param {string} downloadId - Download ID
     */
    removeConvertedFile(downloadId) {
        const fileInfo = this.convertedFiles.get(downloadId);
        
        if (fileInfo) {
            // Delete file from disk
            try {
                if (fs.existsSync(fileInfo.path)) {
                    fs.unlinkSync(fileInfo.path);
                }
            } catch (error) {
                console.error('Error deleting file:', error);
            }
            
            // Remove from tracking
            this.convertedFiles.delete(downloadId);
        }
    }

    /**
     * Create ZIP archive from multiple files
     * @param {string[]} filePaths - Array of file paths to include
     * @param {string} zipName - Name for the ZIP file
     * @returns {Promise<string>} - Path to created ZIP file
     */
    async createZip(filePaths, zipName) {
        return new Promise((resolve, reject) => {
            const outputPath = path.join('converted', zipName);
            const output = fs.createWriteStream(outputPath);
            const archive = archiver('zip', {
                zlib: { level: 9 } // Compression level
            });

            output.on('close', () => {
                resolve(outputPath);
            });

            archive.on('error', (err) => {
                reject(err);
            });

            archive.pipe(output);

            // Add files to archive
            filePaths.forEach(filePath => {
                if (fs.existsSync(filePath)) {
                    const fileName = path.basename(filePath);
                    archive.file(filePath, { name: fileName });
                }
            });

            archive.finalize();
        });
    }

    /**
     * Schedule file for cleanup
     * @param {string} filePath - Path to file
     * @param {number} delay - Delay in milliseconds (default: 5 minutes)
     */
    scheduleFileCleanup(filePath, delay = 5 * 60 * 1000) {
        setTimeout(() => {
            try {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            } catch (error) {
                console.error('Error cleaning up file:', error);
            }
        }, delay);
    }

    /**
     * Clean up expired files
     */
    cleanupExpiredFiles() {
        const now = new Date();
        const expiredIds = [];
        
        // Find expired files
        this.convertedFiles.forEach((fileInfo, downloadId) => {
            const age = now - fileInfo.createdAt;
            if (age > this.maxFileAge) {
                expiredIds.push(downloadId);
            }
        });
        
        // Remove expired files
        expiredIds.forEach(id => {
            this.removeConvertedFile(id);
        });
        
        // Clean up directories
        this.cleanupDirectories(['uploads', 'converted', 'temp']);
        
        console.log(`Cleaned up ${expiredIds.length} expired files`);
    }

    /**
     * Clean up directories of old files
     * @param {string[]} directories - Directories to clean
     */
    cleanupDirectories(directories) {
        directories.forEach(dir => {
            if (!fs.existsSync(dir)) return;
            
            try {
                const files = fs.readdirSync(dir);
                const now = new Date();
                
                files.forEach(file => {
                    const filePath = path.join(dir, file);
                    const stats = fs.statSync(filePath);
                    const age = now - stats.mtime;
                    
                    // Delete files older than max age
                    if (age > this.maxFileAge) {
                        fs.unlinkSync(filePath);
                    }
                });
            } catch (error) {
                console.error(`Error cleaning directory ${dir}:`, error);
            }
        });
    }

    /**
     * Clean up old log files
     */
    cleanupOldLogs() {
        const logDir = 'logs';
        if (!fs.existsSync(logDir)) return;
        
        try {
            const files = fs.readdirSync(logDir);
            const now = new Date();
            
            files.forEach(file => {
                if (!file.endsWith('.log')) return;
                
                const filePath = path.join(logDir, file);
                const stats = fs.statSync(filePath);
                const age = now - stats.mtime;
                
                // Delete log files older than max log age
                if (age > this.maxLogAge) {
                    fs.unlinkSync(filePath);
                }
            });
            
            console.log('Log cleanup completed');
        } catch (error) {
            console.error('Error cleaning logs:', error);
        }
    }

    /**
     * Get file size in human readable format
     * @param {number} bytes - File size in bytes
     * @returns {string} - Human readable file size
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * Validate file type and size
     * @param {Object} file - Multer file object
     * @returns {Object} - Validation result
     */
    validateFile(file) {
        const maxSize = 50 * 1024 * 1024; // 50MB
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
        
        const result = {
            isValid: true,
            errors: []
        };
        
        // Check file size
        if (file.size > maxSize) {
            result.isValid = false;
            result.errors.push(`File too large: ${this.formatFileSize(file.size)} (max: ${this.formatFileSize(maxSize)})`);
        }
        
        // Check file type
        if (!allowedTypes.includes(file.mimetype)) {
            result.isValid = false;
            result.errors.push(`Unsupported file type: ${file.mimetype}`);
        }
        
        // Check file extension
        const extension = path.extname(file.originalname).toLowerCase();
        const allowedExtensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.jpg', '.jpeg', '.png', '.txt'];
        
        if (!allowedExtensions.includes(extension)) {
            result.isValid = false;
            result.errors.push(`Unsupported file extension: ${extension}`);
        }
        
        return result;
    }

    /**
     * Sanitize filename
     * @param {string} filename - Original filename
     * @returns {string} - Sanitized filename
     */
    sanitizeFilename(filename) {
        // Remove dangerous characters
        return filename
            .replace(/[^\w\s.-]/g, '') // Keep only word chars, spaces, dots, hyphens
            .replace(/\s+/g, '-') // Replace spaces with hyphens
            .replace(/--+/g, '-') // Replace multiple hyphens with single
            .replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens
            .toLowerCase();
    }

    /**
     * Get conversion statistics
     * @returns {Object} - Conversion statistics
     */
    getStats() {
        const activeFiles = this.convertedFiles.size;
        const totalDownloads = Array.from(this.convertedFiles.values())
            .reduce((total, file) => total + file.downloads, 0);
        
        return {
            activeFiles,
            totalDownloads,
            maxFileAge: this.maxFileAge,
            maxLogAge: this.maxLogAge
        };
    }

    /**
     * Initialize cleanup schedule
     */
    initializeCleanupSchedule() {
        // Run cleanup every 15 minutes
        setInterval(() => {
            this.cleanupExpiredFiles();
        }, 15 * 60 * 1000);
        
        // Run log cleanup daily
        setInterval(() => {
            this.cleanupOldLogs();
        }, 24 * 60 * 60 * 1000);
    }

    /**
     * Generate secure filename for storage
     * @param {string} originalName - Original filename
     * @param {string} extension - File extension
     * @returns {string} - Secure filename
     */
    generateSecureFilename(originalName, extension) {
        const timestamp = Date.now();
        const random = crypto.randomBytes(8).toString('hex');
        const baseName = path.parse(originalName).name;
        const safeName = this.sanitizeFilename(baseName);
        
        return `${safeName}-${timestamp}-${random}${extension}`;
    }

    /**
     * Check disk space
     * @param {string} directory - Directory to check
     * @returns {Object} - Disk space information
     */
    checkDiskSpace(directory = '.') {
        try {
            const stats = fs.statSync(directory);
            // Note: This is a simple implementation
            // For production, use libraries like 'statvfs' or 'diskusage'
            return {
                available: true,
                message: 'Disk space check not implemented'
            };
        } catch (error) {
            return {
                available: false,
                message: 'Cannot check disk space'
            };
        }
    }

    /**
     * Create backup of important files
     * @param {string} sourceDir - Source directory
     * @param {string} backupDir - Backup directory
     */
    async createBackup(sourceDir, backupDir) {
        try {
            if (!fs.existsSync(backupDir)) {
                fs.mkdirSync(backupDir, { recursive: true });
            }
            
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const backupName = `backup-${timestamp}.zip`;
            
            await this.createZip([sourceDir], path.join(backupDir, backupName));
            
            console.log(`Backup created: ${backupName}`);
        } catch (error) {
            console.error('Backup creation failed:', error);
        }
    }
}

module.exports = FileService;