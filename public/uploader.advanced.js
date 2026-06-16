// Advanced uploader with retry, pause/resume, error recovery
class AdvancedAudioUploader {
  constructor() {
    this.selectedFile = null;
    this.uploadId = null;
    this.uploadProgress = {};
    this.uploadStatus = 'idle'; // idle, uploading, paused, completed, error
    this.startTime = null;
    this.pauseTime = null;
    this.totalPausedTime = 0;
    this.chunkRetry = {}; // Track retry attempts per chunk
    this.maxRetries = 3;
    this.abortControllers = [];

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
    this.fileList = document.getElementById('fileList');
    this.totalChunksEl = document.getElementById('totalChunks');
    this.uploadedChunksEl = document.getElementById('uploadedChunks');
    this.chunkSizeInput = document.getElementById('chunkSize');
    this.concurrentChunksSelect = document.getElementById('concurrentChunks');
  }

  attachEventListeners() {
    this.uploadArea.addEventListener('click', () => this.fileInput.click());
    this.uploadArea.addEventListener('dragover', (e) => this.handleDragOver(e));
    this.uploadArea.addEventListener('dragleave', (e) => this.handleDragLeave(e));
    this.uploadArea.addEventListener('drop', (e) => this.handleDrop(e));
    this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
    this.uploadBtn.addEventListener('click', () => this.toggleUpload());
    this.clearBtn.addEventListener('click', () => this.clearSelection());
    this.refreshBtn.addEventListener('click', () => this.loadFileList());
  }

  // Drag and drop handlers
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
    const files = e.target.files;
    if (files.length === 0) return;

    this.selectedFile = files[0];

    // Validate file
    const maxSize = 500 * 1024 * 1024;
    if (this.selectedFile.size > maxSize) {
      this.showStatus('File quá lớn! Tối đa 500MB', 'error');
      this.selectedFile = null;
      return;
    }

    const audioTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/aac'];
    if (!audioTypes.includes(this.selectedFile.type)) {
      this.showStatus('Loại file không được hỗ trợ', 'error');
      this.selectedFile = null;
      return;
    }

    this.uploadArea.style.borderColor = '#27ae60';
    this.uploadArea.style.background = '#f1f9f1';
    this.uploadBtn.disabled = false;
    this.uploadBtn.textContent = '⬆️ Bắt đầu tải lên';

    this.showStatus(
      `✓ Đã chọn: ${this.selectedFile.name} (${this.formatBytes(this.selectedFile.size)})`,
      'success'
    );
  }

  clearSelection() {
    this.selectedFile = null;
    this.uploadId = null;
    this.fileInput.value = '';
    this.uploadArea.style.borderColor = '#667eea';
    this.uploadArea.style.background = '#f8f9fa';
    this.uploadBtn.disabled = true;
    this.uploadBtn.textContent = '⬆️ Bắt đầu tải lên';
    this.uploadStatus = 'idle';
    this.progressSection.classList.remove('active');
    this.hideStatus();
    this.cancelAllAborts();
  }

  async toggleUpload() {
    if (this.uploadStatus === 'idle') {
      await this.startUpload();
    } else if (this.uploadStatus === 'uploading') {
      this.pauseUpload();
    } else if (this.uploadStatus === 'paused') {
      this.resumeUpload();
    }
  }

  async startUpload() {
    if (!this.selectedFile) {
      this.showStatus('Vui lòng chọn file', 'error');
      return;
    }

    this.uploadBtn.disabled = true;
    this.uploadStatus = 'uploading';
    this.startTime = Date.now();
    this.progressSection.classList.add('active');
    this.fileNameEl.textContent = `Tải lên: ${this.selectedFile.name}`;

    try {
      // Initialize upload session
      const chunkSize = parseInt(this.chunkSizeInput.value) * 1024 * 1024;
      const chunks = this.splitFileIntoChunks(this.selectedFile, chunkSize);
      
      this.totalChunksEl.textContent = chunks.length;
      this.uploadProgress = {};

      // Init session
      await this.initUploadSession(chunks.length, chunkSize);

      // Upload chunks
      await this.uploadChunks(chunks);

      // Check upload status before merge
      const status = await this.getUploadStatus();
      if (status.uploadedChunks !== status.totalChunks) {
        throw new Error('Not all chunks uploaded');
      }

      // Merge chunks
      await this.mergeChunks();
      
      this.showStatus('✅ Tải lên thành công!', 'success');
      this.uploadStatus = 'completed';
      this.clearSelection();
      this.loadFileList();
    } catch (error) {
      console.error('Upload error:', error);
      this.showStatus(`❌ Lỗi: ${error.message}`, 'error');
      this.uploadStatus = 'error';
    } finally {
      this.uploadBtn.disabled = false;
      this.uploadBtn.textContent = '⬆️ Bắt đầu tải lên';
    }
  }

  pauseUpload() {
    this.uploadStatus = 'paused';
    this.pauseTime = Date.now();
    this.cancelAllAborts();
    this.uploadBtn.textContent = '▶️ Tiếp tục tải lên';
    this.uploadBtn.disabled = false;
    this.showStatus('⏸️ Tải lên tạm dừng', 'info');
  }

  resumeUpload() {
    this.uploadStatus = 'uploading';
    this.totalPausedTime += Date.now() - this.pauseTime;
    this.uploadBtn.textContent = '⏸️ Tạm dừng';
    this.uploadBtn.disabled = false;
    this.showStatus('▶️ Tiếp tục tải lên...', 'info');
    this.startUpload();
  }

  cancelAllAborts() {
    this.abortControllers.forEach(controller => {
      try {
        controller.abort();
      } catch (e) {}
    });
    this.abortControllers = [];
  }

  async initUploadSession(totalChunks, chunkSize) {
    const response = await fetch('/api/init-upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: this.selectedFile.name,
        fileSize: this.selectedFile.size,
        mimeType: this.selectedFile.type,
        totalChunks,
        chunkSize
      })
    });

    if (!response.ok) {
      throw new Error('Failed to initialize upload session');
    }

    const result = await response.json();
    this.uploadId = result.uploadId;
  }

  async getUploadStatus() {
    const response = await fetch(`/api/upload-status/${this.uploadId}`);
    if (!response.ok) {
      throw new Error('Failed to get upload status');
    }
    return await response.json();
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

    for (let i = 0; i < chunks.length; i += concurrentCount) {
      if (this.uploadStatus === 'paused') {
        throw new Error('Upload paused');
      }

      const batch = chunks.slice(i, i + concurrentCount);
      const batchPromises = batch.map((chunk, batchIndex) =>
        this.uploadChunkWithRetry(chunk, i + batchIndex, chunks.length)
      );

      await Promise.all(batchPromises);
    }
  }

  async uploadChunkWithRetry(chunk, chunkIndex, totalChunks) {
    if (!(chunkIndex in this.chunkRetry)) {
      this.chunkRetry[chunkIndex] = 0;
    }

    try {
      await this.uploadChunk(chunk, chunkIndex, totalChunks);
    } catch (error) {
      if (this.chunkRetry[chunkIndex] < this.maxRetries) {
        this.chunkRetry[chunkIndex]++;
        console.log(`Retrying chunk ${chunkIndex} (attempt ${this.chunkRetry[chunkIndex]})`);
        
        // Wait before retry (exponential backoff)
        await new Promise(resolve => 
          setTimeout(resolve, Math.pow(2, this.chunkRetry[chunkIndex]) * 1000)
        );
        
        return this.uploadChunkWithRetry(chunk, chunkIndex, totalChunks);
      }
      throw new Error(`Chunk ${chunkIndex} failed after ${this.maxRetries} retries`);
    }
  }

  async uploadChunk(chunk, chunkIndex, totalChunks) {
    const formData = new FormData();
    formData.append('chunk', chunk);
    formData.append('chunkIndex', chunkIndex);
    formData.append('totalChunks', totalChunks);
    formData.append('fileName', this.selectedFile.name);

    const controller = new AbortController();
    this.abortControllers.push(controller);

    try {
      const response = await fetch(`/api/upload-chunk/${this.uploadId}`, {
        method: 'POST',
        body: formData,
        signal: controller.signal
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }

      const result = await response.json();
      this.uploadProgress[chunkIndex] = true;
      this.uploadedChunksEl.textContent = Object.keys(this.uploadProgress).length;
      this.updateProgress(Object.keys(this.uploadProgress).length, totalChunks);
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Upload cancelled');
      }
      throw error;
    }
  }

  updateProgress(current, total) {
    const percentage = Math.round((current / total) * 100);
    this.progressFill.textContent = percentage + '%';
    this.progressFill.style.width = percentage + '%';
    this.progressText.textContent = `${current} / ${total} đoạn`;

    if (this.startTime) {
      const elapsedMs = Date.now() - this.startTime - this.totalPausedTime;
      const elapsedSeconds = elapsedMs / 1000;
      
      if (elapsedSeconds > 0) {
        const bytesUploaded = (current / total) * this.selectedFile.size;
        const speed = bytesUploaded / elapsedSeconds / 1024;
        this.uploadSpeed.textContent = speed.toFixed(2) + ' KB/s';
        
        const remainingBytes = this.selectedFile.size - bytesUploaded;
        const remainingSeconds = Math.round(remainingBytes / (speed * 1024));
        const eta = remainingSeconds > 0 ? `ETA: ${remainingSeconds}s` : 'Hoàn thành!';
        
        this.uploadTime.textContent = `${Math.round(elapsedSeconds)}s (${eta})`;
      }
    }
  }

  async mergeChunks() {
    const response = await fetch(`/api/merge-chunks/${this.uploadId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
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

      this.fileList.innerHTML = data.files
        .map(file => this.createFileElement(file))
        .join('');

      document.querySelectorAll('.btn-delete').forEach((btn, index) => {
        btn.addEventListener('click', () => this.deleteFile(data.files[index].name));
      });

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
            ${file.sizeFormatted} • ${uploadedDate}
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
    if (!confirm(`Bạn có chắc muốn xóa "${fileName}"?`)) return;

    try {
      const response = await fetch(`/api/files/${fileName}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Delete failed');
      
      this.showStatus('✓ File đã được xóa', 'success');
      this.loadFileList();
    } catch (error) {
      this.showStatus(`❌ Lỗi: ${error.message}`, 'error');
    }
  }

  downloadFile(fileName) {
    window.location.href = `/download/${fileName}`;
  }

  showStatus(message, type = 'info') {
    this.statusMessage.textContent = message;
    this.statusMessage.className = `status-message show ${type}`;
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

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  new AdvancedAudioUploader();
});
