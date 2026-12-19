# LockIn

Ứng dụng Android hẹn tự học nhóm, sử dụng Expo Router, React Native và TypeScript.

## Phát triển

- Node.js 24, npm
- Expo SDK 58, React Native 0.88
- Android SDK và máy ảo Pixel_8

Chạy npm ci, npm run android, npm run lint, npm run typecheck và npm test.

Đặt EXPO_PUBLIC_API_BASE_URL nếu cần dùng backend khác. Mặc định app sử dụng backend production của LockIn.

## API

- `npm run gen:api` cập nhật kiểu dữ liệu từ OpenAPI production.
- `npx tsx scripts/smoke.ts` kiểm tra health và gửi yêu cầu OTP đến email smoke test.
- Màn đăng nhập có thể lưu kết quả `verifyOtp` bằng `saveSession`. Khi đăng xuất, gọi `logout` và `clearAll` để xóa phiên và cache.
- Khi gửi mutation, tạo key bằng `createIdempotencyKey` và giữ lại key đó nếu người dùng thử lại cùng yêu cầu.

TypeScript 5.9 đáp ứng peer dependency của openapi-typescript 7.13 và bật strict mode.
