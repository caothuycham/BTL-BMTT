# 🎵 Hệ Thống Tải Lên Âm Thanh Chia Thành Nhiều Đoạn

Một ứng dụng web hoàn chỉnh để tải lên các file âm thanh lớn bằng cách chia thành nhiều đoạn nhỏ (chunking), hỗ trợ tải lên đồng thời nhiều đoạn để tăng tốc độ.

## 🌟 Tính Năng

- ✅ **Chia nhỏ file**: Tự động chia file lớn thành các đoạn nhỏ
- ✅ **Tải lên đồng thời**: Hỗ trợ tải 1-5 đoạn cùng lúc
- ✅ **Theo dõi tiến độ**: Hiển thị phần trăm hoàn thành, số đoạn, tốc độ tải
- ✅ **Kéo thả file**: Hỗ trợ drag & drop
- ✅ **Ghép file**: Tự động ghép các đoạn trên server
- ✅ **Quản lý file**: Xem danh sách, tải về, xóa file
- ✅ **Giao diện hiện đại**: UI đẹp, responsive trên mobile
- ✅ **Xử lý lỗi**: Kiểm tra loại file, kích thước, retry logic

## 📋 Yêu Cầu

- Node.js >= 14.x
- npm hoặc yarn

## 🚀 Cài Đặt

### 1. Clone hoặc tải project
```bash
cd d:\bmtt
```

### 2. Cài đặt dependencies
```bash
npm install
```

### 3. Chạy server
```bash
npm start
```

Server sẽ chạy tại: **http://localhost:3000**

## 📁 Cấu Trúc Project

```
bmtt/
├── server.js              # Backend Express server
├── package.json           # Dependencies
├── public/
│   ├── index.html         # Giao diện web
│   └── uploader.js        # Logic tải lên client
├── uploads/               # Thư mục lưu file đã tải lên
└── chunks/                # Thư mục tạm cho chunks
```

## 🔧 Cách Hoạt Động

### Backend (server.js)

1. **POST `/api/upload-chunk`**
   - Nhận các chunk file từ client
   - Lưu chunk vào thư mục `chunks/`
   - Response: `{ success: true, chunkIndex: 0, message: "..." }`

2. **POST `/api/merge-chunks`**
   - Ghép tất cả chunks theo thứ tự
   - Lưu file hoàn chỉnh vào `uploads/`
   - Xóa chunk files tạm
   - Response: `{ success: true, fileName: "...", fileSize: 12345 }`

3. **GET `/api/files`**
   - Lấy danh sách tất cả file đã tải lên
   - Response: `{ files: [{ name: "...", size: 12345, uploadedAt: "..." }] }`

4. **GET `/download/:fileName`**
   - Tải về file từ server

5. **DELETE `/api/files/:fileName`**
   - Xóa file từ server

### Frontend (uploader.js)

1. **File Selection**
   - Người dùng chọn file qua click hoặc drag & drop
   - Kiểm tra loại file (audio/*)
   - Kiểm tra kích thước (max 500MB)

2. **Chunking**
   - Chia file thành chunks dựa trên kích thước (mặc định 5MB)
   - Mỗi chunk được lưu trong mảng Blob

3. **Concurrent Upload**
   - Tải nhiều chunks cùng lúc (1-5 chunks)
   - Sử dụng batch processing
   - Theo dõi từng chunk

4. **Merge**
   - Sau khi tất cả chunks tải xong
   - Gửi request merge tới server
   - Server ghép file và xóa chunks

5. **Progress Tracking**
   - Cập nhật progress bar
   - Hiển thị tốc độ tải (KB/s)
   - Hiển thị thời gian đã trôi qua

## 💻 Hướng Dẫn Sử Dụng

### 1. Mở ứng dụng
```
Trình duyệt: http://localhost:3000
```

### 2. Chọn file
- Click vào vùng upload hoặc kéo thả file âm thanh
- Hỗ trợ: MP3, WAV, OGG, M4A

### 3. Cấu hình (tuỳ chọn)
- **Kích thước mỗi đoạn**: 1-50 MB (mặc định 5MB)
- **Số đoạn tải đồng thời**: 1-5 (mặc định 3)

### 4. Tải lên
- Click "Bắt đầu tải lên"
- Theo dõi tiến độ trên progress bar
- Chờ tới khi hoàn thành

### 5. Quản lý file
- **Danh sách**: Xem các file đã tải lên
- **Tải về**: Click nút "⬇️ Tải về"
- **Xóa**: Click nút "🗑️ Xóa"

## 📊 Cấu Hình Và Điều Chỉnh

### Thay đổi port server

Sửa trong `server.js`:
```javascript
const PORT = 3000;  // Thay đổi port tại đây
```

### Thay đổi dung lượng tối đa

Sửa trong `server.js`:
```javascript
const MAX_FILE_SIZE = 500 * 1024 * 1024;  // 500MB
```

### Thay đổi loại file hỗ trợ

Sửa trong `public/uploader.js`:
```javascript
const audioTypes = [
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'audio/aac'
];
```

## 🐛 Xử Lý Lỗi Thường Gặp

### Lỗi: "ECONNREFUSED"
- Đảm bảo server đang chạy: `npm start`

### Lỗi: "File quá lớn"
- File phải dưới 500MB
- Có thể tăng giới hạn trong `server.js`

### Upload bị gián đoạn
- Chunks sẽ được lưu tạm
- Có thể retry tải lên
- Xóa thư mục `chunks/` nếu cần reset

### Performance chậm
- Tăng số đoạn tải đồng thời (3-5)
- Giảm kích thước mỗi đoạn
- Kiểm tra tốc độ internet

## 🔐 Bảo Mật

### Khuyến Nghị
- Thêm xác thực người dùng
- Giới hạn dung lượng upload trên server
- Xác minh loại file
- Quét virus trước lưu

### Cải Tiến (tuỳ chọn)

Thêm authentication:
```javascript
// Sử dụng JWT hoặc session
app.post('/api/upload-chunk', authenticate, upload.single('chunk'), ...);
```

## 📈 Tối Ưu Hóa

### Tốc độ tải lên
- Tăng số chunks đồng thời
- Giảm kích thước mỗi chunk
- Kiểm tra bandwidth

### Tiết kiệm bộ nhớ
- Sử dụng stream thay vì buffer
- Xóa chunks sau khi merge
- Giới hạn số chunks đồng thời

### Database (tuỳ chọn)
- Lưu metadata file trong DB
- Theo dõi upload history
- Quản lý quota người dùng

## 🔄 Quy Trình Upload Chi Tiết

```
1. Client: File Selection
   ↓
2. Client: Validation (type, size)
   ↓
3. Client: Chunk Splitting
   ↓
4. Client: Concurrent Upload
   ├─→ POST /api/upload-chunk (chunk 0)
   ├─→ POST /api/upload-chunk (chunk 1)
   └─→ POST /api/upload-chunk (chunk 2)
   ↓
5. Server: Store chunks temporarily
   ↓
6. Client: All chunks uploaded
   ↓
7. Client: POST /api/merge-chunks
   ↓
8. Server: Merge chunks → Save file
   ↓
9. Server: Delete chunk files
   ↓
10. Client: Upload complete ✓
```

## 📱 Responsive Design

- Desktop: Giao diện đầy đủ
- Tablet: 2 cột layout
- Mobile: 1 cột layout, button responsive

## 🎯 Trường Hợp Sử Dụng

- Upload podcast, nhạc vào ứng dụng
- Tải lên file âm thanh ghi âm
- Chia sẻ file audio lớn
- Streaming music platform
- Voice mailing system

## 📝 Các File Bổ Sung (tuỳ chọn)

### .env (Cấu hình môi trường)
```
PORT=3000
MAX_FILE_SIZE=500
UPLOAD_DIR=./uploads
CHUNKS_DIR=./chunks
```

### docker-compose.yml (Container)
```yaml
version: '3'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - ./uploads:/app/uploads
```

## 🤝 Đóng Góp

Nếu có cải tiến hay bug report, vui lòng feedback!

## 📄 License

MIT License

## 🎓 Đề Tài Đồ Án

**Tiêu đề**: Gửi Tập Tin Âm Thanh Chia Thành Nhiều Đoạn

**Mục tiêu**:
- Xây dựng hệ thống tải lên file lớn
- Sử dụng chunking để tối ưu hóa
- Hỗ trợ concurrent upload
- Giao diện user-friendly
- Performance tốt

**Công nghệ**:
- Frontend: HTML5, CSS3, Vanilla JavaScript
- Backend: Node.js, Express
- HTTP: REST API, FormData

---

**Tác giả**: Your Name  
**Ngày cập nhật**: 2026-06-16  
**Phiên bản**: 1.0.0
