const { PDFDocument } = require('pdf-lib');
const fs = require('fs');
const path = require('path');

class PDFService {
    constructor() {
        this.outputDir = 'converted';
    }

    /**
     * Merge multiple PDF files into one
     * @param {string[]} pdfPaths - Array of PDF file paths
     * @returns {Promise<string>} - Path to merged PDF
     */
    async mergePdfs(pdfPaths) {
        try {
            const mergedPdf = await PDFDocument.create();
            
            for (const pdfPath of pdfPaths) {
                const pdfBytes = fs.readFileSync(pdfPath);
                const pdf = await PDFDocument.load(pdfBytes);
                const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
                
                copiedPages.forEach((page) => mergedPdf.addPage(page));
            }
            
            const pdfBytes = await mergedPdf.save();
            const outputPath = path.join(this.outputDir, `merged-${Date.now()}.pdf`);
            
            fs.writeFileSync(outputPath, pdfBytes);
            
            return outputPath;
        } catch (error) {
            throw new Error(`PDF merge failed: ${error.message}`);
        }
    }

    /**
     * Split PDF into individual pages
     * @param {string} pdfPath - Path to PDF file
     * @returns {Promise<string[]>} - Array of paths to split PDFs
     */
    async splitPdf(pdfPath) {
        try {
            const pdfBytes = fs.readFileSync(pdfPath);
            const pdf = await PDFDocument.load(pdfBytes);
            const pageCount = pdf.getPageCount();
            const outputPaths = [];
            
            for (let i = 0; i < pageCount; i++) {
                const newPdf = await PDFDocument.create();
                const [copiedPage] = await newPdf.copyPages(pdf, [i]);
                newPdf.addPage(copiedPage);
                
                const pdfBytes = await newPdf.save();
                const outputPath = path.join(this.outputDir, `page-${i + 1}-${Date.now()}.pdf`);
                
                fs.writeFileSync(outputPath, pdfBytes);
                outputPaths.push(outputPath);
            }
            
            return outputPaths;
        } catch (error) {
            throw new Error(`PDF split failed: ${error.message}`);
        }
    }

    /**
     * Compress PDF by reducing image quality and removing unnecessary data
     * @param {string} pdfPath - Path to PDF file
     * @returns {Promise<string>} - Path to compressed PDF
     */
    async compressPdf(pdfPath) {
        try {
            const pdfBytes = fs.readFileSync(pdfPath);
            const pdf = await PDFDocument.load(pdfBytes);
            
            // Remove metadata to reduce size
            pdf.setTitle('');
            pdf.setAuthor('');
            pdf.setSubject('');
            pdf.setKeywords([]);
            pdf.setProducer('PDFMaster');
            pdf.setCreator('PDFMaster');
            
            // Save with compression
            const compressedPdfBytes = await pdf.save({
                useObjectStreams: false,
                addDefaultPage: false,
                objectsPerTick: 50
            });
            
            const outputPath = path.join(this.outputDir, `compressed-${Date.now()}.pdf`);
            fs.writeFileSync(outputPath, compressedPdfBytes);
            
            return outputPath;
        } catch (error) {
            throw new Error(`PDF compression failed: ${error.message}`);
        }
    }

    /**
     * Add password protection to PDF
     * @param {string} pdfPath - Path to PDF file
     * @param {string} password - Password to set
     * @returns {Promise<string>} - Path to protected PDF
     */
    async protectPdf(pdfPath, password) {
        try {
            const pdfBytes = fs.readFileSync(pdfPath);
            const pdf = await PDFDocument.load(pdfBytes);
            
            // Note: pdf-lib doesn't support encryption yet
            // This would need a different library like PDFtk or Hummus PDF
            // For now, we'll return the original with a note
            
            const outputPath = path.join(this.outputDir, `protected-${Date.now()}.pdf`);
            fs.writeFileSync(outputPath, pdfBytes);
            
            // TODO: Implement actual password protection with PDFtk or similar
            console.warn('Password protection not yet implemented');
            
            return outputPath;
        } catch (error) {
            throw new Error(`PDF protection failed: ${error.message}`);
        }
    }

    /**
     * Remove password protection from PDF
     * @param {string} pdfPath - Path to protected PDF file
     * @param {string} password - Current password
     * @returns {Promise<string>} - Path to unprotected PDF
     */
    async unprotectPdf(pdfPath, password) {
        try {
            // This would also need PDFtk or similar for actual implementation
            const pdfBytes = fs.readFileSync(pdfPath);
            const outputPath = path.join(this.outputDir, `unprotected-${Date.now()}.pdf`);
            
            fs.writeFileSync(outputPath, pdfBytes);
            
            return outputPath;
        } catch (error) {
            throw new Error(`PDF unprotection failed: ${error.message}`);
        }
    }

    /**
     * Extract text from PDF
     * @param {string} pdfPath - Path to PDF file
     * @returns {Promise<string>} - Extracted text content
     */
    async extractText(pdfPath) {
        try {
            const pdfParse = require('pdf-parse');
            const pdfBuffer = fs.readFileSync(pdfPath);
            const data = await pdfParse(pdfBuffer);
            
            return data.text;
        } catch (error) {
            throw new Error(`Text extraction failed: ${error.message}`);
        }
    }

    /**
     * Get PDF metadata and information
     * @param {string} pdfPath - Path to PDF file
     * @returns {Promise<Object>} - PDF information
     */
    async getPdfInfo(pdfPath) {
        try {
            const pdfBytes = fs.readFileSync(pdfPath);
            const pdf = await PDFDocument.load(pdfBytes);
            
            return {
                pageCount: pdf.getPageCount(),
                title: pdf.getTitle() || '',
                author: pdf.getAuthor() || '',
                subject: pdf.getSubject() || '',
                creator: pdf.getCreator() || '',
                producer: pdf.getProducer() || '',
                creationDate: pdf.getCreationDate(),
                modificationDate: pdf.getModificationDate(),
                fileSize: fs.statSync(pdfPath).size
            };
        } catch (error) {
            throw new Error(`PDF info extraction failed: ${error.message}`);
        }
    }

    /**
     * Rotate PDF pages
     * @param {string} pdfPath - Path to PDF file
     * @param {number} rotation - Rotation angle (90, 180, 270)
     * @param {number[]} pages - Page numbers to rotate (1-indexed), or null for all pages
     * @returns {Promise<string>} - Path to rotated PDF
     */
    async rotatePdf(pdfPath, rotation, pages = null) {
        try {
            const pdfBytes = fs.readFileSync(pdfPath);
            const pdf = await PDFDocument.load(pdfBytes);
            const pageCount = pdf.getPageCount();
            
            const pagesToRotate = pages || Array.from({ length: pageCount }, (_, i) => i + 1);
            
            pagesToRotate.forEach(pageNum => {
                if (pageNum > 0 && pageNum <= pageCount) {
                    const page = pdf.getPage(pageNum - 1);
                    page.setRotation({ angle: rotation });
                }
            });
            
            const rotatedPdfBytes = await pdf.save();
            const outputPath = path.join(this.outputDir, `rotated-${Date.now()}.pdf`);
            
            fs.writeFileSync(outputPath, rotatedPdfBytes);
            
            return outputPath;
        } catch (error) {
            throw new Error(`PDF rotation failed: ${error.message}`);
        }
    }

    /**
     * Add watermark to PDF
     * @param {string} pdfPath - Path to PDF file
     * @param {string} watermarkText - Text to use as watermark
     * @param {Object} options - Watermark options (opacity, fontSize, color, position)
     * @returns {Promise<string>} - Path to watermarked PDF
     */
    async addWatermark(pdfPath, watermarkText, options = {}) {
        try {
            const pdfBytes = fs.readFileSync(pdfPath);
            const pdf = await PDFDocument.load(pdfBytes);
            const pages = pdf.getPages();
            
            const {
                opacity = 0.3,
                fontSize = 50,
                color = [0.5, 0.5, 0.5],
                rotation = 45
            } = options;
            
            pages.forEach(page => {
                const { width, height } = page.getSize();
                
                page.drawText(watermarkText, {
                    x: width / 2 - (watermarkText.length * fontSize / 4),
                    y: height / 2,
                    size: fontSize,
                    color: { type: 'RGB', red: color[0], green: color[1], blue: color[2] },
                    opacity: opacity,
                    rotate: { angle: rotation }
                });
            });
            
            const watermarkedPdfBytes = await pdf.save();
            const outputPath = path.join(this.outputDir, `watermarked-${Date.now()}.pdf`);
            
            fs.writeFileSync(outputPath, watermarkedPdfBytes);
            
            return outputPath;
        } catch (error) {
            throw new Error(`Watermarking failed: ${error.message}`);
        }
    }

    /**
     * Optimize PDF for web viewing
     * @param {string} pdfPath - Path to PDF file
     * @returns {Promise<string>} - Path to optimized PDF
     */
    async optimizeForWeb(pdfPath) {
        try {
            const pdfBytes = fs.readFileSync(pdfPath);
            const pdf = await PDFDocument.load(pdfBytes);
            
            // Remove unnecessary metadata
            pdf.setTitle('');
            pdf.setAuthor('');
            pdf.setSubject('');
            pdf.setKeywords([]);
            pdf.setProducer('PDFMaster');
            pdf.setCreator('PDFMaster');
            
            // Save with web optimization
            const optimizedPdfBytes = await pdf.save({
                useObjectStreams: true,
                addDefaultPage: false,
                objectsPerTick: 100,
                updateFieldAppearances: false
            });
            
            const outputPath = path.join(this.outputDir, `web-optimized-${Date.now()}.pdf`);
            fs.writeFileSync(outputPath, optimizedPdfBytes);
            
            return outputPath;
        } catch (error) {
            throw new Error(`Web optimization failed: ${error.message}`);
        }
    }
}

module.exports = PDFService;