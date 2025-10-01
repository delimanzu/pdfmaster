const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');
const XLSX = require('xlsx');
const PDFDocument = require('pdfkit');
const sharp = require('sharp');
const pdf2pic = require('pdf2pic');
const pdfParse = require('pdf-parse');

class ConversionService {
    constructor() {
        this.outputDir = 'converted';
        this.tempDir = 'temp';
        
        // Create directories if they don't exist
        if (!fs.existsSync(this.outputDir)) {
            fs.mkdirSync(this.outputDir, { recursive: true });
        }
        if (!fs.existsSync(this.tempDir)) {
            fs.mkdirSync(this.tempDir, { recursive: true });
        }
    }

    /**
     * Convert PDF to Word document
     * @param {string} pdfPath - Path to PDF file
     * @returns {Promise<string>} - Path to converted Word file
     */
    async pdfToWord(pdfPath) {
        try {
            // Extract text from PDF
            const pdfBuffer = fs.readFileSync(pdfPath);
            const data = await pdfParse(pdfBuffer);
            
            // Create a simple Word document with extracted text
            const outputPath = path.join(this.outputDir, `converted-${Date.now()}.docx`);
            
            // For a more sophisticated conversion, you would use libraries like:
            // - pdf2docx (Python library that can be called via child_process)
            // - Adobe PDF Services API
            // - Or commercial solutions
            
            // Simple implementation: create HTML that Word can import
            const htmlContent = `
                <html>
                <head>
                    <meta charset="UTF-8">
                    <title>Converted Document</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; margin: 40px; }
                        p { margin-bottom: 12px; }
                    </style>
                </head>
                <body>
                    ${data.text.split('\n').map(line => `<p>${this.escapeHtml(line)}</p>`).join('')}
                </body>
                </html>
            `;
            
            // Save as .html first, then rename to .docx for Word compatibility
            const htmlPath = outputPath.replace('.docx', '.html');
            fs.writeFileSync(htmlPath, htmlContent);
            
            // For demo purposes, we'll rename the HTML file to DOCX
            // In production, use proper DOCX generation libraries
            fs.renameSync(htmlPath, outputPath);
            
            return outputPath;
        } catch (error) {
            throw new Error(`PDF to Word conversion failed: ${error.message}`);
        }
    }

    /**
     * Convert PDF to Excel spreadsheet
     * @param {string} pdfPath - Path to PDF file
     * @returns {Promise<string>} - Path to converted Excel file
     */
    async pdfToExcel(pdfPath) {
        try {
            // Extract text from PDF
            const pdfBuffer = fs.readFileSync(pdfPath);
            const data = await pdfParse(pdfBuffer);
            
            // Parse text into tabular data (simple implementation)
            const lines = data.text.split('\n').filter(line => line.trim());
            const worksheetData = [];
            
            // Try to detect tabular data patterns
            lines.forEach((line, index) => {
                // Split by multiple spaces or tabs to detect columns
                const columns = line.split(/\s{2,}|\t/).filter(col => col.trim());
                if (columns.length > 1) {
                    worksheetData.push(columns);
                } else if (line.trim()) {
                    worksheetData.push([line.trim()]);
                }
            });
            
            // Create Excel workbook
            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);
            
            // Auto-size columns
            const range = XLSX.utils.decode_range(worksheet['!ref']);
            const colWidths = [];
            for (let C = range.s.c; C <= range.e.c; ++C) {
                let maxWidth = 0;
                for (let R = range.s.r; R <= range.e.r; ++R) {
                    const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
                    const cell = worksheet[cellAddress];
                    if (cell && cell.v) {
                        maxWidth = Math.max(maxWidth, cell.v.toString().length);
                    }
                }
                colWidths[C] = { wch: Math.min(maxWidth + 2, 50) };
            }
            worksheet['!cols'] = colWidths;
            
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Converted Data');
            
            const outputPath = path.join(this.outputDir, `converted-${Date.now()}.xlsx`);
            XLSX.writeFile(workbook, outputPath);
            
            return outputPath;
        } catch (error) {
            throw new Error(`PDF to Excel conversion failed: ${error.message}`);
        }
    }

    /**
     * Convert PDF to images (JPG/PNG)
     * @param {string} pdfPath - Path to PDF file
     * @param {Object} options - Conversion options
     * @returns {Promise<string[]>} - Array of paths to converted images
     */
    async pdfToImages(pdfPath, options = {}) {
        try {
            const {
                format = 'jpeg',
                quality = 90,
                density = 200,
                saveDir = this.outputDir
            } = options;
            
            const convert = pdf2pic.fromPath(pdfPath, {
                density: density,
                saveFilename: `page-${Date.now()}`,
                savePath: saveDir,
                format: format,
                width: 2480, // A4 at 300 DPI width
                height: 3508 // A4 at 300 DPI height
            });
            
            const results = await convert.bulk(-1); // Convert all pages
            const imagePaths = results.map(result => result.path);
            
            // Optimize images with Sharp
            const optimizedPaths = [];
            for (const imagePath of imagePaths) {
                const optimizedPath = imagePath.replace(/\.(jpg|jpeg|png)$/, `-optimized.${format}`);
                
                await sharp(imagePath)
                    .jpeg({ quality: quality, progressive: true })
                    .png({ compressionLevel: 6, progressive: true })
                    .toFile(optimizedPath);
                
                // Remove original and keep optimized
                fs.unlinkSync(imagePath);
                optimizedPaths.push(optimizedPath);
            }
            
            return optimizedPaths;
        } catch (error) {
            throw new Error(`PDF to images conversion failed: ${error.message}`);
        }
    }

    /**
     * Convert Word document to PDF
     * @param {string} docPath - Path to Word document
     * @returns {Promise<string>} - Path to converted PDF
     */
    async wordToPdf(docPath) {
        try {
            // Extract content from Word document
            const result = await mammoth.extractRawText({ path: docPath });
            const text = result.value;
            
            // Create PDF using PDFKit
            const outputPath = path.join(this.outputDir, `converted-${Date.now()}.pdf`);
            const doc = new PDFDocument({
                margin: 72, // 1 inch margins
                font: 'Times-Roman'
            });
            
            doc.pipe(fs.createWriteStream(outputPath));
            
            // Add title
            doc.fontSize(16).font('Times-Bold').text('Converted Document', { align: 'center' });
            doc.moveDown();
            
            // Add content
            doc.fontSize(12).font('Times-Roman');
            
            // Split text into paragraphs and add to PDF
            const paragraphs = text.split('\n\n').filter(p => p.trim());
            paragraphs.forEach(paragraph => {
                doc.text(paragraph.trim(), {
                    align: 'left',
                    indent: 20,
                    paragraphGap: 5
                });
                doc.moveDown(0.5);
            });
            
            doc.end();
            
            return new Promise((resolve, reject) => {
                doc.on('end', () => resolve(outputPath));
                doc.on('error', reject);
            });
        } catch (error) {
            throw new Error(`Word to PDF conversion failed: ${error.message}`);
        }
    }

    /**
     * Convert Excel to PDF
     * @param {string} excelPath - Path to Excel file
     * @returns {Promise<string>} - Path to converted PDF
     */
    async excelToPdf(excelPath) {
        try {
            // Read Excel file
            const workbook = XLSX.readFile(excelPath);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            
            // Convert to JSON for easier processing
            const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            
            // Create PDF
            const outputPath = path.join(this.outputDir, `converted-${Date.now()}.pdf`);
            const doc = new PDFDocument({ margin: 50, layout: 'landscape' });
            
            doc.pipe(fs.createWriteStream(outputPath));
            
            // Add title
            doc.fontSize(16).text(`Excel Sheet: ${sheetName}`, { align: 'center' });
            doc.moveDown();
            
            // Create table
            doc.fontSize(10);
            const startX = 50;
            let currentY = doc.y;
            const rowHeight = 20;
            const colWidth = 100;
            
            data.forEach((row, rowIndex) => {
                if (row.length === 0) return;
                
                // Check if we need a new page
                if (currentY > 500) {
                    doc.addPage();
                    currentY = 50;
                }
                
                row.forEach((cell, colIndex) => {
                    const x = startX + (colIndex * colWidth);
                    const cellText = cell ? cell.toString() : '';
                    
                    // Draw cell border
                    doc.rect(x, currentY, colWidth, rowHeight).stroke();
                    
                    // Add cell content
                    doc.text(cellText, x + 5, currentY + 5, {
                        width: colWidth - 10,
                        height: rowHeight - 10,
                        ellipsis: true
                    });
                });
                
                currentY += rowHeight;
            });
            
            doc.end();
            
            return new Promise((resolve, reject) => {
                doc.on('end', () => resolve(outputPath));
                doc.on('error', reject);
            });
        } catch (error) {
            throw new Error(`Excel to PDF conversion failed: ${error.message}`);
        }
    }

    /**
     * Convert images to PDF
     * @param {string[]} imagePaths - Array of image file paths
     * @param {Object} options - Conversion options
     * @returns {Promise<string>} - Path to converted PDF
     */
    async imagesToPdf(imagePaths, options = {}) {
        try {
            const {
                pageSize = 'A4',
                margin = 50,
                fit = 'inside' // 'inside', 'cover', 'fill'
            } = options;
            
            const outputPath = path.join(this.outputDir, `images-to-pdf-${Date.now()}.pdf`);
            const doc = new PDFDocument({
                margin: margin,
                autoFirstPage: false
            });
            
            doc.pipe(fs.createWriteStream(outputPath));
            
            for (const imagePath of imagePaths) {
                try {
                    // Get image info
                    const imageInfo = await sharp(imagePath).metadata();
                    
                    // Add new page
                    doc.addPage({ size: pageSize });
                    
                    // Calculate dimensions to fit page
                    const pageWidth = doc.page.width - (margin * 2);
                    const pageHeight = doc.page.height - (margin * 2);
                    
                    let imgWidth = imageInfo.width;
                    let imgHeight = imageInfo.height;
                    
                    // Scale image to fit page
                    const widthRatio = pageWidth / imgWidth;
                    const heightRatio = pageHeight / imgHeight;
                    
                    if (fit === 'inside') {
                        const ratio = Math.min(widthRatio, heightRatio);
                        imgWidth *= ratio;
                        imgHeight *= ratio;
                    } else if (fit === 'cover') {
                        const ratio = Math.max(widthRatio, heightRatio);
                        imgWidth *= ratio;
                        imgHeight *= ratio;
                    }
                    
                    // Center the image
                    const x = margin + (pageWidth - imgWidth) / 2;
                    const y = margin + (pageHeight - imgHeight) / 2;
                    
                    doc.image(imagePath, x, y, {
                        width: imgWidth,
                        height: imgHeight
                    });
                } catch (imageError) {
                    console.error(`Error processing image ${imagePath}:`, imageError);
                    // Skip this image and continue
                    continue;
                }
            }
            
            doc.end();
            
            return new Promise((resolve, reject) => {
                doc.on('end', () => resolve(outputPath));
                doc.on('error', reject);
            });
        } catch (error) {
            throw new Error(`Images to PDF conversion failed: ${error.message}`);
        }
    }

    /**
     * Convert text file to PDF
     * @param {string} textPath - Path to text file
     * @param {Object} options - Conversion options
     * @returns {Promise<string>} - Path to converted PDF
     */
    async textToPdf(textPath, options = {}) {
        try {
            const {
                fontSize = 12,
                fontFamily = 'Times-Roman',
                lineHeight = 1.2,
                margin = 72
            } = options;
            
            const textContent = fs.readFileSync(textPath, 'utf8');
            const outputPath = path.join(this.outputDir, `text-to-pdf-${Date.now()}.pdf`);
            
            const doc = new PDFDocument({
                margin: margin,
                font: fontFamily
            });
            
            doc.pipe(fs.createWriteStream(outputPath));
            
            doc.fontSize(fontSize);
            doc.text(textContent, {
                align: 'left',
                lineGap: fontSize * (lineHeight - 1)
            });
            
            doc.end();
            
            return new Promise((resolve, reject) => {
                doc.on('end', () => resolve(outputPath));
                doc.on('error', reject);
            });
        } catch (error) {
            throw new Error(`Text to PDF conversion failed: ${error.message}`);
        }
    }

    /**
     * Get supported conversion formats for a file
     * @param {string} filePath - Path to file
     * @returns {string[]} - Array of supported output formats
     */
    getSupportedFormats(filePath) {
        const extension = path.extname(filePath).toLowerCase();
        
        const formatMap = {
            '.pdf': ['docx', 'xlsx', 'jpg', 'png', 'txt'],
            '.docx': ['pdf', 'txt'],
            '.doc': ['pdf', 'txt'],
            '.xlsx': ['pdf', 'txt'],
            '.xls': ['pdf', 'txt'],
            '.pptx': ['pdf', 'jpg', 'png'],
            '.ppt': ['pdf', 'jpg', 'png'],
            '.jpg': ['pdf'],
            '.jpeg': ['pdf'],
            '.png': ['pdf'],
            '.txt': ['pdf', 'docx']
        };
        
        return formatMap[extension] || [];
    }

    /**
     * Escape HTML special characters
     * @param {string} text - Text to escape
     * @returns {string} - Escaped text
     */
    escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }

    /**
     * Validate file for conversion
     * @param {string} filePath - Path to file
     * @param {string} targetFormat - Target format
     * @returns {boolean} - Whether conversion is supported
     */
    isConversionSupported(filePath, targetFormat) {
        const supportedFormats = this.getSupportedFormats(filePath);
        return supportedFormats.includes(targetFormat);
    }

    /**
     * Get file information
     * @param {string} filePath - Path to file
     * @returns {Object} - File information
     */
    getFileInfo(filePath) {
        const stats = fs.statSync(filePath);
        const extension = path.extname(filePath).toLowerCase();
        const baseName = path.basename(filePath, extension);
        
        return {
            name: path.basename(filePath),
            baseName: baseName,
            extension: extension,
            size: stats.size,
            created: stats.birthtime,
            modified: stats.mtime,
            supportedFormats: this.getSupportedFormats(filePath)
        };
    }
}

module.exports = ConversionService;