# LockIn

Ứng dụng Android hẹn tự học nhóm, sử dụng Expo Router, React Native và TypeScript.

## Phát triển

- Node.js 24, npm
- Expo SDK 58, React Native 0.88
- Android SDK và máy ảo Pixel_8

Chạy npm ci, npm run android, npm run lint, npm run typecheck và npm test.

Đặt EXPO_PUBLIC_API_BASE_URL nếu cần dùng backend khác. Mặc định app sử dụng backend production của LockIn.

## Lịch với dữ liệu mẫu trên Android

Mở máy ảo Pixel_8 và chạy trong PowerShell từ thư mục dự án sau khi cài dependencies.

```powershell
$env:EXPO_PUBLIC_MOCK = '1'
npx expo start --android --go --localhost --port 8083
```

Metro dùng phiên Minh An trong bộ nhớ và chặn các yêu cầu API của app. Đồng hồ mẫu bắt đầu lúc 15:20 ngày 12/11/2026 theo giờ Việt Nam. Có thể tạo, sửa, hủy và gửi lại lời mời. Không có email thật được gửi. Tải lại toàn bộ app để đặt lại dữ liệu, phiên SecureStore thật vẫn được giữ nguyên.

Để dùng lại backend thật, dừng Metro, chạy `Remove-Item Env:EXPO_PUBLIC_MOCK` rồi khởi động lại Metro. Chỉ bật mock trong môi trường phát triển.

## API

- `npm run gen:api` cập nhật kiểu dữ liệu từ OpenAPI production.
- `npx tsx scripts/smoke.ts` kiểm tra health và gửi yêu cầu OTP đến email smoke test.
- Màn đăng nhập có thể lưu kết quả `verifyOtp` bằng `saveSession`. Khi đăng xuất, gọi `logout` và `clearAll` để xóa phiên và cache.
- Khi gửi mutation, tạo key bằng `createIdempotencyKey` và giữ lại key đó nếu người dùng thử lại cùng yêu cầu.

TypeScript 5.9 đáp ứng peer dependency của openapi-typescript 7.13 và bật strict mode.
