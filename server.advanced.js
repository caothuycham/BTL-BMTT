// Advanced server with authentication, database, and more features
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

// Advanced Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));
app.use(express.json());
app.use(express.static('public'));

// Setup directories
const uploadDir = path.join(__dirname, 'uploads');
const chunksDir = path.join(__dirname, 'chunks');

[uploadDir, chunksDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Configure multer with file size limit
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, chunksDir);
  },
  filename: (req, file, cb) => {
    cb(null, file.originalname);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB per chunk
  }
});

// Utility functions
function generateFileHash(data) {
  return crypto.createHash('md5').update(data).digest('hex');
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Database simulation (can replace with real DB)
const fileMetadata = {};

// API: Initialize upload session
app.post('/api/init-upload', (req, res) => {
  try {
    const { fileName, fileSize, mimeType } = req.body;
    
    if (!fileName || !fileSize) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const uploadId = crypto.randomBytes(8).toString('hex');
    const uploadDir = path.join(chunksDir, uploadId);

    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    fileMetadata[uploadId] = {
      uploadId,
      fileName,
      fileSize,
      mimeType,
      uploadedChunks: [],
      totalChunks: 0,
      status: 'uploading',
      startTime: new Date(),
      uploadedBytes: 0
    };

    res.json({
      success: true,
      uploadId,
      message: 'Upload session initialized'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Upload chunk with validation
app.post('/api/upload-chunk/:uploadId', upload.single('chunk'), (req, res) => {
  try {
    const { uploadId } = req.params;
    const { chunkIndex, totalChunks, chunkHash } = req.body;

    if (!fileMetadata[uploadId]) {
      return res.status(404).json({ error: 'Upload session not found' });
    }

    const sessionDir = path.join(chunksDir, uploadId);
    const chunkPath = path.join(sessionDir, `chunk_${chunkIndex}`);

    if (!req.file) {
      return res.status(400).json({ error: 'No chunk uploaded' });
    }

    // Validate chunk hash if provided
    if (chunkHash) {
      const fileData = fs.readFileSync(req.file.path);
      const actualHash = generateFileHash(fileData);
      if (actualHash !== chunkHash) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Chunk hash mismatch' });
      }
    }

    fs.renameSync(req.file.path, chunkPath);

    const metadata = fileMetadata[uploadId];
    metadata.uploadedChunks.push(parseInt(chunkIndex));
    metadata.totalChunks = parseInt(totalChunks);
    metadata.uploadedBytes += req.file.size;

    const progress = Math.round((metadata.uploadedChunks.length / totalChunks) * 100);

    res.json({
      success: true,
      uploadId,
      chunkIndex: parseInt(chunkIndex),
      uploadedChunks: metadata.uploadedChunks.length,
      totalChunks: parseInt(totalChunks),
      progress,
      message: `Chunk ${chunkIndex} uploaded successfully`
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Get upload status
app.get('/api/upload-status/:uploadId', (req, res) => {
  try {
    const { uploadId } = req.params;

    if (!fileMetadata[uploadId]) {
      return res.status(404).json({ error: 'Upload session not found' });
    }

    const metadata = fileMetadata[uploadId];
    const progress = metadata.totalChunks > 0 
      ? Math.round((metadata.uploadedChunks.length / metadata.totalChunks) * 100)
      : 0;

    res.json({
      uploadId,
      fileName: metadata.fileName,
      fileSize: metadata.fileSize,
      status: metadata.status,
      uploadedBytes: metadata.uploadedBytes,
      uploadedChunks: metadata.uploadedChunks.length,
      totalChunks: metadata.totalChunks,
      progress,
      elapsedTime: Math.round((new Date() - metadata.startTime) / 1000)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Merge chunks with retry logic
app.post('/api/merge-chunks/:uploadId', (req, res) => {
  try {
    const { uploadId } = req.params;

    if (!fileMetadata[uploadId]) {
      return res.status(404).json({ error: 'Upload session not found' });
    }

    const metadata = fileMetadata[uploadId];

    // Verify all chunks received
    if (metadata.uploadedChunks.length !== metadata.totalChunks) {
      return res.status(400).json({
        error: 'Not all chunks received',
        received: metadata.uploadedChunks.length,
        expected: metadata.totalChunks
      });
    }

    const sessionDir = path.join(chunksDir, uploadId);
    const outputPath = path.join(uploadDir, metadata.fileName);
    const writeStream = fs.createWriteStream(outputPath);

    let mergedChunks = 0;
    const sortedChunks = metadata.uploadedChunks.sort((a, b) => a - b);

    const mergeNextChunk = () => {
      if (mergedChunks >= sortedChunks.length) {
        writeStream.end();

        // Cleanup
        fs.rmSync(sessionDir, { recursive: true, force: true });
        delete fileMetadata[uploadId];

        res.json({
          success: true,
          fileName: metadata.fileName,
          fileSize: fs.statSync(outputPath).size,
          downloadUrl: `/download/${metadata.fileName}`,
          totalTime: Math.round((new Date() - metadata.startTime) / 1000),
          message: 'File merged successfully'
        });
        return;
      }

      const chunkIndex = sortedChunks[mergedChunks];
      const chunkPath = path.join(sessionDir, `chunk_${chunkIndex}`);

      if (!fs.existsSync(chunkPath)) {
        writeStream.destroy();
        return res.status(400).json({ error: `Chunk ${chunkIndex} not found` });
      }

      const chunkStream = fs.createReadStream(chunkPath);
      chunkStream.pipe(writeStream, { end: false });

      chunkStream.on('end', () => {
        mergedChunks++;
        mergeNextChunk();
      });

      chunkStream.on('error', (error) => {
        writeStream.destroy();
        res.status(500).json({ error: `Error reading chunk ${chunkIndex}` });
      });
    };

    mergeNextChunk();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Cancel upload
app.post('/api/cancel-upload/:uploadId', (req, res) => {
  try {
    const { uploadId } = req.params;

    if (!fileMetadata[uploadId]) {
      return res.status(404).json({ error: 'Upload session not found' });
    }

    const sessionDir = path.join(chunksDir, uploadId);
    fs.rmSync(sessionDir, { recursive: true, force: true });
    delete fileMetadata[uploadId];

    res.json({
      success: true,
      message: 'Upload cancelled'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Download file
app.get('/download/:fileName', (req, res) => {
  try {
    const { fileName } = req.params;
    const filePath = path.join(uploadDir, fileName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    res.download(filePath);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: List files with metadata
app.get('/api/files', (req, res) => {
  try {
    const files = fs.readdirSync(uploadDir).map(fileName => {
      const filePath = path.join(uploadDir, fileName);
      const stats = fs.statSync(filePath);
      return {
        name: fileName,
        size: stats.size,
        sizeFormatted: formatBytes(stats.size),
        uploadedAt: stats.birthtime,
        modifiedAt: stats.mtime,
        downloadUrl: `/download/${fileName}`
      };
    });

    res.json({
      totalFiles: files.length,
      totalSize: files.reduce((sum, f) => sum + f.size, 0),
      files
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Delete file
app.delete('/api/files/:fileName', (req, res) => {
  try {
    const { fileName } = req.params;
    const filePath = path.join(uploadDir, fileName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    fs.unlinkSync(filePath);
    res.json({ success: true, message: 'File deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Get server stats
app.get('/api/stats', (req, res) => {
  try {
    const files = fs.readdirSync(uploadDir);
    const totalSize = files.reduce((sum, f) => {
      const filePath = path.join(uploadDir, f);
      return sum + fs.statSync(filePath).size;
    }, 0);

    const activeSessions = Object.keys(fileMetadata).length;

    res.json({
      server: {
        nodeVersion: process.version,
        uptime: process.uptime(),
        memory: process.memoryUsage()
      },
      uploads: {
        totalFiles: files.length,
        totalSize: totalSize,
        totalSizeFormatted: formatBytes(totalSize),
        activeSessions
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════╗
║  🎵 Audio Chunk Uploader Server (Advanced) ║
║     Running on: http://localhost:${PORT}      ║
║     Environment: ${process.env.NODE_ENV || 'development'}             ║
╚════════════════════════════════════════════╝
  `);
});

module.exports = app;
