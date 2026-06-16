class AudioChunkUploader {
  constructor() {
    this.selectedFiles = [];
    this.selectedFile = null;
    this.uploadProgress = {};
    this.startTime = null;
    this.initializeElements();
    this.attachEventListeners();
    this.loadFileList();
  }

  initializeElements() {
    this.uploadArea = document.getElementById('uploadArea');
    this.fileInput = document.getElementById('fileInput');
    this.uploadBtn = document.getElementById('uploadBtn');
    this.clearBtn = document.getElementById('clearBtn');
    this.refreshBtn = document.getElementById('refreshBtn');
    this.progressSection = document.getElementById('progressSection');
    this.progressFill = document.getElementById('progressFill');
    this.progressText = document.getElementById('progressText');
    this.uploadSpeed = document.getElementById('uploadSpeed');
    this.uploadTime = document.getElementById('uploadTime');
    this.fileNameEl = document.getElementById('fileName');
    this.statusMessage = document.getElementById('statusMessage');
    this.fileInfoSection = document.getElementById('fileInfoSection');
    this.fileInfoContent = document.getElementById('fileInfoContent');
    this.fileList = document.getElementById('fileList');
    this.totalChunksEl = document.getElementById('totalChunks');
    this.uploadedChunksEl = document.getElementById('uploadedChunks');
    this.chunkSizeInput = document.getElementById('chunkSize');
    this.concurrentChunksSelect = document.getElementById('concurrentChunks');
  }

  attachEventListeners() {
    // Upload area click and drag
    this.uploadArea.addEventListener('click', () => this.fileInput.click());
    this.uploadArea.addEventListener('dragover', (e) => this.handleDragOver(e));
    this.uploadArea.addEventListener('dragleave', (e) => this.handleDragLeave(e));
    this.uploadArea.addEventListener('drop', (e) => this.handleDrop(e));

    // File input change
    this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));

    // Buttons
    this.uploadBtn.addEventListener('click', () => this.startUpload());
    this.clearBtn.addEventListener('click', () => this.clearSelection());
    this.refreshBtn.addEventListener('click', () => this.loadFileList());
  }

  handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    this.uploadArea.classList.add('dragover');
  }

  handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    this.uploadArea.classList.remove('dragover');
  }

  handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    this.uploadArea.classList.remove('dragover');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      this.fileInput.files = files;
      this.handleFileSelect({ target: { files } });
    }
  }

  handleFileSelect(e) {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    const maxSize = 500 * 1024 * 1024; // 500MB
    const audioTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/aac'];

    for (const file of files) {
      if (file.size > maxSize) {
        this.showStatus(`File quá lớn: ${file.name}. Tối đa 500MB`, 'error');
        this.selectedFiles = [];
        return;
      }

      if (!audioTypes.includes(file.type)) {
        this.showStatus(`Loại file không được hỗ trợ: ${file.name}`, 'error');
        this.selectedFiles = [];
        return;
      }
    }

    this.selectedFiles = files;
    this.selectedFile = files[0];

    this.uploadArea.style.borderColor = '#27ae60';
    this.uploadArea.style.background = '#f1f9f1';
    this.uploadBtn.disabled = false;

    const summary = files.length > 1
      ? `✓ Đã chọn ${files.length} file` 
      : `✓ Đã chọn: ${files[0].name} (${this.formatBytes(files[0].size)})`;

    this.showStatus(summary, 'success');
    this.showFileInfo(files);
  }

  clearSelection() {
    this.selectedFiles = [];
    this.selectedFile = null;
    this.fileInput.value = '';
    this.uploadArea.style.borderColor = '#667eea';
    this.uploadArea.style.background = '#f8f9fa';
    this.uploadBtn.disabled = true;
    this.progressSection.classList.remove('active');
    this.fileInfoContent.textContent = 'Chưa có file nào được chọn';
    this.hideStatus();
  }

  async showFileInfo(files) {
    const file = files[0];
    const duration = await this.getAudioDuration(file).catch(() => null);
    const chunkSize = parseInt(this.chunkSizeInput.value) * 1024 * 1024;
    const totalChunks = this.splitFileIntoChunks(file, chunkSize).length;

    const fileCount = files.length;
    const durationText = duration ? this.formatDuration(duration) : 'Không xác định';
    const fileInfo = [];

    if (fileCount > 1) {
      fileInfo.push(`Số file: ${fileCount}`);
    }

    fileInfo.push(`Tên file: ${file.name}`);
    fileInfo.push(`Loại file: ${file.type || 'Không xác định'}`);
    fileInfo.push(`Kích thước: ${this.formatBytes(file.size)}`);
    fileInfo.push(`Thời lượng: ${durationText}`);
    fileInfo.push(`Số chunk (ước tính): ${totalChunks}`);

    this.fileInfoContent.innerHTML = fileInfo.map(line => `<div>${line}</div>`).join('');
  }

  getAudioDuration(file) {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      const objectUrl = URL.createObjectURL(file);
      audio.preload = 'metadata';
      audio.src = objectUrl;

      audio.addEventListener('loadedmetadata', () => {
        URL.revokeObjectURL(objectUrl);
        resolve(audio.duration);
      }, { once: true });

      audio.addEventListener('error', () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Không thể xác định thời lượng audio'));
      }, { once: true });
    });
  }

  formatDuration(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    return `${minutes}m ${secs}s`;
  }

  async startUpload() {
    if (!this.selectedFiles.length) {
      this.showStatus('Vui lòng chọn file', 'error');
      return;
    }

    this.uploadBtn.disabled = true;
    this.startTime = Date.now();
    this.progressSection.classList.add('active');

    try {
      await this.uploadFilesSequentially();
      this.showStatus('✅ Tất cả file đã được tải lên thành công!', 'success');
      this.clearSelection();
      this.loadFileList();
    } catch (error) {
      console.error('Upload error:', error);
      this.showStatus(`❌ Lỗi: ${error.message}`, 'error');
    } finally {
      this.uploadBtn.disabled = false;
    }
  }

  async uploadFilesSequentially() {
    for (let i = 0; i < this.selectedFiles.length; i++) {
      this.selectedFile = this.selectedFiles[i];
      this.uploadProgress = {};
      this.startTime = Date.now();
      const chunkSize = parseInt(this.chunkSizeInput.value) * 1024 * 1024;
      const chunks = this.splitFileIntoChunks(this.selectedFile, chunkSize);

      this.fileNameEl.textContent = `Tải lên (${i + 1}/${this.selectedFiles.length}): ${this.selectedFile.name}`;
      this.totalChunksEl.textContent = chunks.length;
      this.uploadedChunksEl.textContent = '0';
      this.updateProgress(0, chunks.length);
      this.showFileInfo([this.selectedFile]);

      await this.uploadChunks(chunks);
      await this.mergeChunks(this.selectedFile.name, chunks.length);
    }
  }

  splitFileIntoChunks(file, chunkSize) {
    const chunks = [];
    let start = 0;

    while (start < file.size) {
      const end = Math.min(start + chunkSize, file.size);
      chunks.push(file.slice(start, end));
      start = end;
    }

    return chunks;
  }

  async uploadChunks(chunks) {
    const concurrentCount = parseInt(this.concurrentChunksSelect.value);
    let uploadedCount = 0;

    for (let i = 0; i < chunks.length; i += concurrentCount) {
      const batch = chunks.slice(i, i + concurrentCount);
      const batchPromises = batch.map((chunk, batchIndex) =>
        this.uploadChunk(chunk, i + batchIndex, chunks.length)
      );

      await Promise.all(batchPromises);
      uploadedCount += batch.length;
      this.updateProgress(uploadedCount, chunks.length);
    }
  }

  async uploadChunk(chunk, chunkIndex, totalChunks) {
    const formData = new FormData();
    formData.append('chunk', chunk);
    formData.append('chunkIndex', chunkIndex);
    formData.append('totalChunks', totalChunks);
    formData.append('fileName', this.selectedFile.name);

    try {
      const response = await fetch('/api/upload-chunk', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }

      const result = await response.json();
      this.uploadProgress[chunkIndex] = true;
      this.uploadedChunksEl.textContent = Object.keys(this.uploadProgress).length;
    } catch (error) {
      throw new Error(`Chunk ${chunkIndex} upload failed: ${error.message}`);
    }
  }

  updateProgress(current, total) {
    const percentage = Math.round((current / total) * 100);
    this.progressFill.textContent = percentage + '%';
    this.progressFill.style.width = percentage + '%';
    this.progressText.textContent = `${current} / ${total} đoạn`;

    // Calculate upload speed
    const elapsedSeconds = (Date.now() - this.startTime) / 1000;
    const speed = (this.selectedFile.size / total) * current / elapsedSeconds / 1024;
    this.uploadSpeed.textContent = speed.toFixed(2) + ' KB/s';

    // Update time
    this.uploadTime.textContent = Math.round(elapsedSeconds) + 's';
  }

  async mergeChunks(fileName, totalChunks) {
    const response = await fetch('/api/merge-chunks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fileName,
        totalChunks,
        mimeType: this.selectedFile.type
      })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Merge failed');
    }

    return await response.json();
  }

  async loadFileList() {
    try {
      const response = await fetch('/api/files');
      const data = await response.json();

      if (data.files.length === 0) {
        this.fileList.innerHTML = '<div class="empty-state">Chưa có file nào</div>';
        return;
      }

      this.fileList.innerHTML = data.files.map(file => this.createFileElement(file)).join('');

      // Attach delete event listeners
      document.querySelectorAll('.btn-delete').forEach((btn, index) => {
        btn.addEventListener('click', () => this.deleteFile(data.files[index].name));
      });

      // Attach download event listeners
      document.querySelectorAll('.btn-download').forEach((btn, index) => {
        btn.addEventListener('click', () => this.downloadFile(data.files[index].name));
      });
    } catch (error) {
      console.error('Error loading files:', error);
    }
  }

  createFileElement(file) {
    const uploadedDate = new Date(file.uploadedAt).toLocaleString('vi-VN');
    
    return `
      <div class="file-item">
        <div class="file-info">
          <div class="file-info-name">🎵 ${file.name}</div>
          <div class="file-info-details">
            ${file.sizeInMB} MB • Tải lên: ${uploadedDate}
          </div>
        </div>
        <div class="file-actions">
          <button class="btn-download btn-small">⬇️ Tải về</button>
          <button class="btn-delete btn-small">🗑️ Xóa</button>
        </div>
      </div>
    `;
  }

  async deleteFile(fileName) {
    if (!confirm(`Bạn có chắc muốn xóa "${fileName}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/files/${fileName}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Delete failed');
      }

      this.showStatus('✓ File đã được xóa', 'success');
      this.loadFileList();
    } catch (error) {
      this.showStatus(`❌ Lỗi khi xóa: ${error.message}`, 'error');
    }
  }

  downloadFile(fileName) {
    window.location.href = `/download/${fileName}`;
  }

  showStatus(message, type = 'info') {
    this.statusMessage.textContent = message;
    this.statusMessage.className = `status-message show ${type}`;
    
    // Auto hide after 5 seconds if success
    if (type === 'success') {
      setTimeout(() => this.hideStatus(), 5000);
    }
  }

  hideStatus() {
    this.statusMessage.classList.remove('show');
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new AudioChunkUploader();
});
