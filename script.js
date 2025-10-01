// PDFMaster - Frontend JavaScript
class PDFConverter {
    constructor() {
        this.init();
        this.setupEventListeners();
        this.supportedFormats = {
            'pdf': ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'txt'],
            'doc': ['pdf'],
            'docx': ['pdf'],
            'xls': ['pdf'],
            'xlsx': ['pdf'],
            'ppt': ['pdf'],
            'pptx': ['pdf'],
            'jpg': ['pdf'],
            'jpeg': ['pdf'],
            'png': ['pdf'],
            'txt': ['pdf']
        };
    }

    init() {
        this.uploadArea = document.getElementById('uploadArea');
        this.fileInput = document.getElementById('fileInput');
        this.setupMobileMenu();
    }

    setupEventListeners() {
        // File upload events
        this.uploadArea.addEventListener('click', () => {
            this.fileInput.click();
        });

        this.fileInput.addEventListener('change', (e) => {
            this.handleFileSelect(e.target.files);
        });

        // Drag and drop events
        this.uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.uploadArea.classList.add('dragover');
        });

        this.uploadArea.addEventListener('dragleave', (e) => {
            e.preventDefault();
            this.uploadArea.classList.remove('dragover');
        });

        this.uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.uploadArea.classList.remove('dragover');
            this.handleFileSelect(e.dataTransfer.files);
        });

        // Tool button events
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tool = e.currentTarget.dataset.tool;
                this.handleToolClick(tool);
            });
        });

        // Tool card events
        document.querySelectorAll('.tool-card').forEach(card => {
            card.addEventListener('click', (e) => {
                const toolType = this.getToolTypeFromCard(card);
                this.handleToolClick(toolType);
            });
        });
    }

    setupMobileMenu() {
        const hamburger = document.querySelector('.hamburger');
        const navMenu = document.querySelector('.nav-menu');

        if (hamburger && navMenu) {
            hamburger.addEventListener('click', () => {
                hamburger.classList.toggle('active');
                navMenu.classList.toggle('active');
            });

            // Close mobile menu when clicking on a link
            document.querySelectorAll('.nav-link').forEach(link => {
                link.addEventListener('click', () => {
                    hamburger.classList.remove('active');
                    navMenu.classList.remove('active');
                });
            });
        }
    }

    handleFileSelect(files) {
        if (files.length === 0) return;

        const fileArray = Array.from(files);
        const validFiles = fileArray.filter(file => this.validateFile(file));

        if (validFiles.length === 0) {
            this.showMessage('Please select valid files (PDF, Word, Excel, PowerPoint, Images)', 'error');
            return;
        }

        if (validFiles.length === 1) {
            this.showConversionOptions(validFiles[0]);
        } else {
            this.showBatchConversionOptions(validFiles);
        }
    }

    validateFile(file) {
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

        const maxSize = 50 * 1024 * 1024; // 50MB

        if (!allowedTypes.includes(file.type)) {
            this.showMessage(`Unsupported file type: ${file.name}`, 'error');
            return false;
        }

        if (file.size > maxSize) {
            this.showMessage(`File too large: ${file.name} (max 50MB)`, 'error');
            return false;
        }

        return true;
    }

    showConversionOptions(file) {
        const fileExtension = this.getFileExtension(file.name);
        const availableFormats = this.supportedFormats[fileExtension] || [];

        if (availableFormats.length === 0) {
            this.showMessage('No conversion options available for this file type', 'error');
            return;
        }

        this.createConversionModal(file, availableFormats);
    }

    showBatchConversionOptions(files) {
        // For batch operations, we'll show options for common operations
        this.createBatchConversionModal(files);
    }

    createConversionModal(file, formats) {
        // Remove existing modal if any
        const existingModal = document.querySelector('.conversion-modal');
        if (existingModal) {
            existingModal.remove();
        }

        const modal = document.createElement('div');
        modal.className = 'conversion-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Convert ${file.name}</h3>
                    <button class="close-modal">&times;</button>
                </div>
                <div class="modal-body">
                    <p>Choose output format:</p>
                    <div class="format-options">
                        ${formats.map(format => `
                            <button class="format-btn" data-format="${format}">
                                <i class="fas fa-file-${this.getFormatIcon(format)}"></i>
                                ${format.toUpperCase()}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Event listeners for modal
        modal.querySelector('.close-modal').addEventListener('click', () => {
            modal.remove();
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });

        modal.querySelectorAll('.format-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const format = e.currentTarget.dataset.format;
                this.startConversion(file, format);
                modal.remove();
            });
        });
    }

    createBatchConversionModal(files) {
        const modal = document.createElement('div');
        modal.className = 'conversion-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Batch Convert ${files.length} Files</h3>
                    <button class="close-modal">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="batch-options">
                        <button class="batch-btn" data-action="merge-pdf">
                            <i class="fas fa-object-group"></i>
                            Merge to PDF
                        </button>
                        <button class="batch-btn" data-action="convert-pdf">
                            <i class="fas fa-file-pdf"></i>
                            Convert All to PDF
                        </button>
                        <button class="batch-btn" data-action="compress">
                            <i class="fas fa-compress-alt"></i>
                            Compress All
                        </button>
                    </div>
                    <div class="file-list">
                        ${files.map(file => `<div class="file-item">${file.name}</div>`).join('')}
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Event listeners
        modal.querySelector('.close-modal').addEventListener('click', () => {
            modal.remove();
        });

        modal.querySelectorAll('.batch-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const action = e.currentTarget.dataset.action;
                this.startBatchConversion(files, action);
                modal.remove();
            });
        });
    }

    async startConversion(file, targetFormat) {
        try {
            this.showLoading();
            
            const formData = new FormData();
            formData.append('file', file);
            
            // Determine API endpoint based on conversion type
            let endpoint = '';
            const sourceFormat = this.getFileExtension(file.name);
            
            if (sourceFormat === 'pdf' && targetFormat === 'docx') {
                endpoint = '/api/convert/pdf-to-word';
            } else if (sourceFormat === 'pdf' && targetFormat === 'xlsx') {
                endpoint = '/api/convert/pdf-to-excel';
            } else if (sourceFormat === 'pdf' && (targetFormat === 'jpg' || targetFormat === 'png')) {
                endpoint = '/api/convert/pdf-to-images';
            } else if ((sourceFormat === 'doc' || sourceFormat === 'docx') && targetFormat === 'pdf') {
                endpoint = '/api/convert/word-to-pdf';
            } else {
                throw new Error('Conversion type not supported');
            }
            
            const response = await fetch(endpoint, {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Conversion failed');
            }
            
            const result = await response.json();
            
            this.hideLoading();
            this.showMessage(result.message, 'success');
            this.showDownloadLink(result.filename, targetFormat, result.downloadId);
            
            // Track successful conversion
            this.trackConversion(sourceFormat, targetFormat);
            
        } catch (error) {
            this.hideLoading();
            this.showMessage(`Conversion failed: ${error.message}`, 'error');
            console.error('Conversion error:', error);
        }
    }

    async startBatchConversion(files, action) {
        try {
            this.showLoading();
            
            const formData = new FormData();
            files.forEach(file => {
                formData.append('files', file);
            });
            
            let endpoint = '';
            if (action === 'merge-pdf') {
                endpoint = '/api/merge-pdf';
            } else if (action === 'convert-pdf') {
                endpoint = '/api/convert/images-to-pdf';
            } else if (action === 'compress') {
                endpoint = '/api/compress-pdf';
                // For compress, send files one by one
                const results = [];
                for (const file of files) {
                    const singleFormData = new FormData();
                    singleFormData.append('file', file);
                    const response = await fetch(endpoint, {
                        method: 'POST',
                        body: singleFormData
                    });
                    const result = await response.json();
                    results.push(result);
                }
                this.hideLoading();
                this.showMessage(`Successfully compressed ${files.length} files`, 'success');
                return;
            }
            
            const response = await fetch(endpoint, {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Batch conversion failed');
            }
            
            const result = await response.json();
            
            this.hideLoading();
            this.showMessage(result.message, 'success');
            this.showDownloadLink(result.filename, 'pdf', result.downloadId);
            
            // Track batch conversion
            this.trackBatchConversion(action, files.length);
            
        } catch (error) {
            this.hideLoading();
            this.showMessage(`Batch conversion failed: ${error.message}`, 'error');
            console.error('Batch conversion error:', error);
        }
    }

    showDownloadLink(fileName, format, downloadId) {
        const downloadArea = document.createElement('div');
        downloadArea.className = 'download-area';
        downloadArea.innerHTML = `
            <div class="download-content">
                <i class="fas fa-download"></i>
                <h3>File Ready!</h3>
                <p>${fileName}</p>
                <button class="download-btn" data-download-id="${downloadId}">Download File</button>
                <small>File will be deleted automatically in 1 hour</small>
            </div>
        `;

        // Add download functionality
        const downloadBtn = downloadArea.querySelector('.download-btn');
        downloadBtn.addEventListener('click', () => {
            this.downloadFile(downloadId, fileName);
        });

        // Insert after upload area
        this.uploadArea.parentNode.insertBefore(downloadArea, this.uploadArea.nextSibling);

        // Auto-remove after 30 seconds
        setTimeout(() => {
            if (downloadArea.parentNode) {
                downloadArea.remove();
            }
        }, 30000);
    }

    async downloadFile(downloadId, fileName) {
        try {
            const response = await fetch(`/api/download/${downloadId}`);
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Download failed');
            }
            
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            
            // Clean up
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            
            this.showMessage('Download started successfully!', 'success');
            
        } catch (error) {
            this.showMessage(`Download failed: ${error.message}`, 'error');
            console.error('Download error:', error);
        }
    }

    handleToolClick(tool) {
        switch(tool) {
            case 'pdf-to-word':
                this.showToolModal('PDF to Word', 'pdf', 'docx');
                break;
            case 'pdf-to-excel':
                this.showToolModal('PDF to Excel', 'pdf', 'xlsx');
                break;
            case 'merge-pdf':
                this.showMergeModal();
                break;
            case 'compress-pdf':
                this.showCompressModal();
                break;
            default:
                this.fileInput.click();
        }
    }

    showToolModal(title, inputFormat, outputFormat) {
        const modal = document.createElement('div');
        modal.className = 'conversion-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${title}</h3>
                    <button class="close-modal">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="tool-upload-area">
                        <i class="fas fa-cloud-upload-alt"></i>
                        <h4>Select ${inputFormat.toUpperCase()} files</h4>
                        <p>Click here or drag & drop</p>
                        <input type="file" class="tool-file-input" accept=".${inputFormat}" multiple>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const toolUploadArea = modal.querySelector('.tool-upload-area');
        const toolFileInput = modal.querySelector('.tool-file-input');

        toolUploadArea.addEventListener('click', () => {
            toolFileInput.click();
        });

        toolFileInput.addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            if (files.length > 0) {
                modal.remove();
                files.forEach(file => {
                    this.startConversion(file, outputFormat);
                });
            }
        });

        modal.querySelector('.close-modal').addEventListener('click', () => {
            modal.remove();
        });
    }

    showMergeModal() {
        const modal = document.createElement('div');
        modal.className = 'conversion-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Merge PDF Files</h3>
                    <button class="close-modal">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="tool-upload-area">
                        <i class="fas fa-object-group"></i>
                        <h4>Select PDF files to merge</h4>
                        <p>Multiple files will be combined into one PDF</p>
                        <input type="file" class="tool-file-input" accept=".pdf" multiple>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        this.setupModalEvents(modal, 'merge');
    }

    showCompressModal() {
        const modal = document.createElement('div');
        modal.className = 'conversion-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Compress PDF</h3>
                    <button class="close-modal">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="tool-upload-area">
                        <i class="fas fa-compress-alt"></i>
                        <h4>Select PDF files to compress</h4>
                        <p>Reduce file size while maintaining quality</p>
                        <input type="file" class="tool-file-input" accept=".pdf" multiple>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        this.setupModalEvents(modal, 'compress');
    }

    setupModalEvents(modal, action) {
        const toolUploadArea = modal.querySelector('.tool-upload-area');
        const toolFileInput = modal.querySelector('.tool-file-input');

        toolUploadArea.addEventListener('click', () => {
            toolFileInput.click();
        });

        toolFileInput.addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            if (files.length > 0) {
                this.startBatchConversion(files, action);
                modal.remove();
            }
        });

        modal.querySelector('.close-modal').addEventListener('click', () => {
            modal.remove();
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    getToolTypeFromCard(card) {
        const title = card.querySelector('h4').textContent.toLowerCase();
        
        if (title.includes('word')) return 'pdf-to-word';
        if (title.includes('excel')) return 'pdf-to-excel';
        if (title.includes('powerpoint')) return 'pdf-to-powerpoint';
        if (title.includes('images')) return 'pdf-to-images';
        if (title.includes('merge')) return 'merge-pdf';
        if (title.includes('split')) return 'split-pdf';
        if (title.includes('compress')) return 'compress-pdf';
        if (title.includes('protect')) return 'protect-pdf';
        
        return 'general';
    }

    getFileExtension(filename) {
        return filename.split('.').pop().toLowerCase();
    }

    getFormatIcon(format) {
        const iconMap = {
            'pdf': 'pdf',
            'doc': 'word',
            'docx': 'word',
            'xls': 'excel',
            'xlsx': 'excel',
            'ppt': 'powerpoint',
            'pptx': 'powerpoint',
            'jpg': 'image',
            'jpeg': 'image',
            'png': 'image',
            'txt': 'alt'
        };
        return iconMap[format] || 'file';
    }

    showLoading() {
        let loading = document.querySelector('.loading');
        if (!loading) {
            loading = document.createElement('div');
            loading.className = 'loading';
            loading.innerHTML = `
                <div class="loading-content">
                    <div class="spinner"></div>
                    <p>Converting your file...</p>
                </div>
            `;
            document.body.appendChild(loading);
        }
        loading.classList.add('active');
    }

    hideLoading() {
        const loading = document.querySelector('.loading');
        if (loading) {
            loading.classList.remove('active');
        }
    }

    showMessage(text, type = 'success') {
        // Remove existing messages
        document.querySelectorAll('.message').forEach(msg => msg.remove());

        const message = document.createElement('div');
        message.className = `message ${type}`;
        message.textContent = text;

        // Insert after hero section
        const hero = document.querySelector('.hero');
        hero.parentNode.insertBefore(message, hero.nextSibling);

        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (message.parentNode) {
                message.remove();
            }
        }, 5000);
    }

    trackConversion(fromFormat, toFormat) {
        // Google Analytics tracking (replace with your GA tracking ID)
        if (typeof gtag !== 'undefined') {
            gtag('event', 'conversion', {
                'event_category': 'PDF Tools',
                'event_label': `${fromFormat}_to_${toFormat}`,
                'value': 1
            });
        }
    }

    trackBatchConversion(action, fileCount) {
        if (typeof gtag !== 'undefined') {
            gtag('event', 'batch_conversion', {
                'event_category': 'PDF Tools',
                'event_label': action,
                'value': fileCount
            });
        }
    }
}

// Initialize the PDF converter when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new PDFConverter();
});

// Add CSS for modals and other dynamic elements
const additionalCSS = `
.conversion-modal {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0,0,0,0.8);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 10000;
}

.modal-content {
    background: white;
    border-radius: 15px;
    padding: 2rem;
    max-width: 500px;
    width: 90%;
    max-height: 80vh;
    overflow-y: auto;
}

.modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.5rem;
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 1rem;
}

.modal-header h3 {
    color: #2d3748;
    margin: 0;
}

.close-modal {
    background: none;
    border: none;
    font-size: 2rem;
    cursor: pointer;
    color: #718096;
    padding: 0;
    width: 30px;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.close-modal:hover {
    color: #e53e3e;
}

.format-options {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 1rem;
    margin-top: 1rem;
}

.format-btn {
    background: #f7fafc;
    border: 2px solid #e2e8f0;
    border-radius: 10px;
    padding: 1rem;
    cursor: pointer;
    transition: all 0.3s ease;
    text-align: center;
    font-weight: 500;
}

.format-btn:hover {
    border-color: #e53e3e;
    background: #fff5f5;
    transform: translateY(-2px);
}

.format-btn i {
    display: block;
    font-size: 2rem;
    color: #e53e3e;
    margin-bottom: 0.5rem;
}

.batch-options {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1rem;
    margin-bottom: 1.5rem;
}

.batch-btn {
    background: #f7fafc;
    border: 2px solid #e2e8f0;
    border-radius: 10px;
    padding: 1rem;
    cursor: pointer;
    transition: all 0.3s ease;
    display: flex;
    align-items: center;
    gap: 1rem;
    font-weight: 500;
}

.batch-btn:hover {
    border-color: #e53e3e;
    background: #fff5f5;
}

.batch-btn i {
    font-size: 1.5rem;
    color: #e53e3e;
}

.file-list {
    max-height: 200px;
    overflow-y: auto;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 1rem;
}

.file-item {
    padding: 0.5rem;
    border-bottom: 1px solid #f1f5f9;
    color: #4a5568;
}

.file-item:last-child {
    border-bottom: none;
}

.tool-upload-area {
    border: 2px dashed #e2e8f0;
    border-radius: 10px;
    padding: 2rem;
    text-align: center;
    cursor: pointer;
    transition: all 0.3s ease;
    position: relative;
}

.tool-upload-area:hover {
    border-color: #e53e3e;
    background: #fff5f5;
}

.tool-upload-area i {
    font-size: 3rem;
    color: #e53e3e;
    margin-bottom: 1rem;
}

.tool-upload-area h4 {
    color: #2d3748;
    margin-bottom: 0.5rem;
}

.tool-upload-area p {
    color: #718096;
}

.tool-file-input {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
}

.download-area {
    background: linear-gradient(135deg, #48bb78, #38a169);
    color: white;
    border-radius: 15px;
    padding: 2rem;
    margin: 2rem auto;
    max-width: 500px;
    text-align: center;
    animation: slideIn 0.5s ease;
}

.download-content i {
    font-size: 3rem;
    margin-bottom: 1rem;
    opacity: 0.9;
}

.download-content h3 {
    margin-bottom: 0.5rem;
}

.download-content p {
    margin-bottom: 1.5rem;
    opacity: 0.9;
}

.download-btn {
    background: rgba(255,255,255,0.2);
    border: 2px solid rgba(255,255,255,0.3);
    color: white;
    padding: 0.75rem 2rem;
    border-radius: 8px;
    cursor: pointer;
    font-weight: 500;
    transition: all 0.3s ease;
    margin-bottom: 1rem;
    display: block;
    width: 200px;
    margin-left: auto;
    margin-right: auto;
}

.download-btn:hover {
    background: rgba(255,255,255,0.3);
    transform: translateY(-2px);
}

.loading-content {
    text-align: center;
    color: white;
}

.loading-content p {
    margin-top: 1rem;
    font-size: 1.1rem;
}

@keyframes slideIn {
    from {
        opacity: 0;
        transform: translateY(30px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@media (max-width: 768px) {
    .modal-content {
        margin: 1rem;
        padding: 1.5rem;
    }
    
    .format-options {
        grid-template-columns: repeat(2, 1fr);
    }
}
`;

// Inject additional CSS
const styleSheet = document.createElement('style');
styleSheet.textContent = additionalCSS;
document.head.appendChild(styleSheet);