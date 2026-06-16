# 🚀 Hướng Dẫn Chạy Hệ Thống Tải Lên Âm Thanh

## ⚙️ Yêu Cầu Hệ Thống

- **Node.js**: v14.0 trở lên
- **npm**: v6.0 trở lên
- **RAM**: Tối thiểu 512MB
- **Disk**: Tối thiểu 1GB (tuỳ chỉnh)
- **Bandwidth**: Không giới hạn

## 📦 Cài Đặt Ban Đầu

### 1. Mở Command Prompt hoặc PowerShell
```bash
# Windows PowerShell
cd d:\bmtt

# Hoặc Command Prompt
cd d:\bmtt
```

### 2. Cài đặt Dependencies
```bash
npm install
```

Output mong đợi:
```
npm warn ...
added XX packages in Xs
```

### 3. Kiểm tra cài đặt
```bash
node --version
npm --version
```

## ▶️ Chạy Server

### Mode Phát Triển (Development)
```bash
npm start
```

Output:
```
🎵 Audio Server running at http://localhost:3000
```

### Mode Nâng Cao (với retry, pause/resume)
```bash
node server.advanced.js
```

### Chạy với Nodemon (tự restart khi code thay đổi)
```bash
npm install -g nodemon
npm run dev
```

## 🌐 Truy Cập Ứng Dụng

**URL**: http://localhost:3000

Mở trong trình duyệt:
- Chrome/Edge/Firefox: Nhập URL ở thanh địa chỉ
- Safari: Tương tự

## 📂 Cấu Trúc Thư Mục

```
d:\bmtt\
├── server.js                 # Server cơ bản
├── server.advanced.js        # Server nâng cao
├── package.json              # Dependencies
├── public/
│   ├── index.html           # Giao diện
│   ├── uploader.js          # Client cơ bản
│   └── uploader.advanced.js # Client nâng cao
├── uploads/                 # Folder file đã upload (tự tạo)
└── chunks/                  # Folder chunks tạm (tự tạo)
```

## 🧪 Kiểm Tra Hoạt Động

### 1. Kiểm Tra Server Chạy
```bash
curl http://localhost:3000
```

### 2. Kiểm Tra API
```bash
# Kiểm tra list files
curl http://localhost:3000/api/files

# Kiểm tra stats (server.advanced.js)
curl http://localhost:3000/api/stats
```

### 3. Upload File Test
- Mở: http://localhost:3000
- Chọn file âm thanh (MP3, WAV, OGG, M4A)
- Thay đổi cấu hình (tuỳ chọn)
- Click "Bắt đầu tải lên"

## 🔧 Cấu Hình

### Thay đổi Port

**Cách 1**: Sửa trong code (server.js)
```javascript
const PORT = 3000;  // Thay 3000 thành port khác
```

**Cách 2**: Dùng Environment Variable
```bash
# Windows PowerShell
$env:PORT=8080
npm start

# Windows Command Prompt
set PORT=8080
npm start

# Linux/Mac
PORT=8080 npm start
```

### Thay đổi Giới Hạn File

Trong `server.js`:
```javascript
const MAX_FILE_SIZE = 500 * 1024 * 1024;  // 500MB
```

### Thay đổi Folder Upload

Trong `server.js`:
```javascript
const uploadDir = path.join(__dirname, 'uploads');
const chunksDir = path.join(__dirname, 'chunks');
```

## 🐳 Chạy Với Docker

### 1. Cài Docker Desktop
- Download: https://www.docker.com/products/docker-desktop
- Install và khởi động

### 2. Build và Run
```bash
# Build image
docker build -t audio-uploader .

# Run container
docker run -p 3000:3000 -v /path/to/uploads:/app/uploads audio-uploader
```

### 3. Docker Compose
```bash
docker-compose up -d
```

**Kiểm tra**: http://localhost:3000

## 🧹 Dọn Dẹp

### Xóa Thư Mục Tạm
```bash
# Windows
rmdir /s /q chunks
mkdir chunks

# Linux/Mac
rm -rf chunks
mkdir chunks
```

### Reset Toàn Bộ
```bash
# Xóa node_modules
rm -r node_modules

# Reinstall
npm install
```

## 🐛 Troubleshooting

### Lỗi: "Port 3000 đang được sử dụng"

```bash
# Tìm process dùng port 3000
# Windows
netstat -ano | findstr :3000

# Linux/Mac
lsof -i :3000

# Kill process
# Windows
taskkill /PID [PID] /F

# Linux/Mac
kill -9 [PID]
```

### Lỗi: "Cannot find module"
```bash
# Reinstall dependencies
rm -r node_modules package-lock.json
npm install
```

### Lỗi: "EACCES permission denied"
```bash
# Linux/Mac
sudo npm install -g npm
sudo chown -R $USER ~/.npm
```

### Server không response
```bash
# Restart server
# Bấm Ctrl+C để dừng, sau đó
npm start
```

## 📊 Monitoring

### Kiểm Tra Memory Usage
```bash
# Windows (PowerShell)
Get-Process node | Select-Object Id, Name, WorkingSet

# Linux/Mac
top -p $(pgrep -f "node server")
```

### View Logs
```bash
# Server logs tự động hiển thị trong terminal
# Nếu cần lưu vào file:
npm start > server.log 2>&1
```

## 🔐 Bảo Mật (Production)

### 1. Thêm HTTPS

```bash
npm install https
```

### 2. Tạo SSL Certificate
```bash
# Dùng OpenSSL
openssl req -nodes -new -x509 -keyout key.pem -out cert.pem
```

### 3. Sửa server.js
```javascript
const https = require('https');
const fs = require('fs');

const options = {
  key: fs.readFileSync('key.pem'),
  cert: fs.readFileSync('cert.pem')
};

https.createServer(options, app).listen(PORT);
```

### 4. Thêm CORS
```javascript
app.use(cors({
  origin: 'https://yourdomain.com'
}));
```

## 📈 Tối Ưu Hóa Performance

### 1. Tăng Concurrent Uploads
- Cài đặt client: 4-5 đoạn cùng lúc
- Server xử lý đủ nhanh

### 2. Giảm Chunk Size
- Từ 5MB xuống 1-2MB
- Tốc độ chậm: giảm chunk size
- Tốc độ nhanh: tăng concurrent

### 3. Compression
```bash
npm install compression
```

Thêm vào server.js:
```javascript
const compression = require('compression');
app.use(compression());
```

## 🚀 Deploy Production

### Render.com
1. Push code lên GitHub
2. Connect repository tại Render.com
3. Deploy tự động

### Heroku
```bash
npm install -g heroku-cli
heroku login
heroku create app-name
git push heroku main
```

### AWS/Azure/DigitalOcean
- Chạy trên Ubuntu/CentOS
- Sử dụng PM2 để quản lý process
- Setup reverse proxy (Nginx)

## 📚 Tài Liệu Thêm

- [Express.js Docs](https://expressjs.com)
- [Node.js Docs](https://nodejs.org/docs)
- [Multer Docs](https://github.com/expressjs/multer)
- [REST API Best Practices](https://restfulapi.net)

## ✅ Checklist Trước Khi Bảo Vệ

- [ ] Test upload file nhỏ (1MB)
- [ ] Test upload file lớn (100MB+)
- [ ] Test pause/resume (nếu dùng server.advanced)
- [ ] Test download file
- [ ] Test delete file
- [ ] Test error cases
- [ ] Kiểm tra UI/UX
- [ ] Performance test (speed, memory)
- [ ] Security review
- [ ] Documentation complete

---

**Cần Giúp?** Kiểm tra lại các bước hoặc tham khảo README.md
