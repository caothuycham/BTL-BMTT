const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Setup upload directory
const uploadDir = path.join(__dirname, 'uploads');
const chunksDir = path.join(__dirname, 'chunks');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(chunksDir)) {
  fs.mkdirSync(chunksDir, { recursive: true });
}

// Configure multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, chunksDir);
  },
  filename: (req, file, cb) => {
    cb(null, file.originalname);
  }
});

const upload = multer({ storage });

// API: Upload chunk
app.post('/api/upload-chunk', upload.single('chunk'), (req, res) => {
  try {
    const { chunkIndex, totalChunks, fileName } = req.body;
    
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const chunkPath = path.join(chunksDir, `${fileName}.chunk${chunkIndex}`);
    const tempPath = req.file.path;

    // Rename chunk with proper naming
    fs.renameSync(tempPath, chunkPath);

    console.log(`✓ Chunk ${chunkIndex}/${totalChunks} of ${fileName} uploaded`);
    
    res.json({
      success: true,
      chunkIndex: parseInt(chunkIndex),
      message: `Chunk ${chunkIndex} uploaded successfully`
    });
  } catch (error) {
    console.error('Error uploading chunk:', error);
    res.status(500).json({ error: 'Failed to upload chunk' });
  }
});

// API: Merge chunks
app.post('/api/merge-chunks', (req, res) => {
  try {
    const { fileName, totalChunks, mimeType } = req.body;
    
    const outputPath = path.join(uploadDir, fileName);
    const writeStream = fs.createWriteStream(outputPath);

    let chunksMerged = 0;

    // Merge chunks in order
    const mergeNextChunk = () => {
      if (chunksMerged >= totalChunks) {
        writeStream.end();
        
        // Clean up chunk files
        for (let i = 0; i < totalChunks; i++) {
          const chunkPath = path.join(chunksDir, `${fileName}.chunk${i}`);
          if (fs.existsSync(chunkPath)) {
            fs.unlinkSync(chunkPath);
          }
        }

        console.log(`✓ File ${fileName} merged successfully`);
        res.json({
          success: true,
          fileName,
          fileSize: fs.statSync(outputPath).size,
          downloadUrl: `/download/${fileName}`,
          message: 'File merged successfully'
        });
        return;
      }

      const chunkPath = path.join(chunksDir, `${fileName}.chunk${chunksMerged}`);
      
      if (!fs.existsSync(chunkPath)) {
        writeStream.destroy();
        return res.status(400).json({ error: `Chunk ${chunksMerged} not found` });
      }

      const chunkStream = fs.createReadStream(chunkPath);
      chunkStream.pipe(writeStream, { end: false });
      
      chunkStream.on('end', () => {
        fs.unlinkSync(chunkPath);
        chunksMerged++;
        mergeNextChunk();
      });

      chunkStream.on('error', (error) => {
        writeStream.destroy();
        res.status(500).json({ error: 'Error reading chunk' });
      });
    };

    mergeNextChunk();
  } catch (error) {
    console.error('Error merging chunks:', error);
    res.status(500).json({ error: 'Failed to merge chunks' });
  }
});

// API: Get upload progress
app.get('/api/progress/:fileName', (req, res) => {
  try {
    const { fileName } = req.params;
    const chunks = fs.readdirSync(chunksDir)
      .filter(f => f.startsWith(fileName));
    
    res.json({
      fileName,
      uploadedChunks: chunks.length
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get progress' });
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
    res.status(500).json({ error: 'Failed to download file' });
  }
});

// API: List uploaded files
app.get('/api/files', (req, res) => {
  try {
    const files = fs.readdirSync(uploadDir).map(fileName => {
      const filePath = path.join(uploadDir, fileName);
      const stats = fs.statSync(filePath);
      return {
        name: fileName,
        size: stats.size,
        sizeInMB: (stats.size / (1024 * 1024)).toFixed(2),
        uploadedAt: stats.birthtime
      };
    });

    res.json({ files });
  } catch (error) {
    res.status(500).json({ error: 'Failed to list files' });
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
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🎵 Audio Server running at http://localhost:${PORT}`);
});
