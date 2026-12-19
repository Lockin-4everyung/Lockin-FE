# LockIn

Ứng dụng Android hẹn tự học nhóm, sử dụng Expo Router, React Native và TypeScript.

## Phát triển

- Node.js 24, npm
- Expo SDK 58, React Native 0.88
- Android SDK và máy ảo Pixel_8

Chạy npm ci, npm run android, npm run lint, npm run typecheck và npm test.

Đặt EXPO_PUBLIC_API_BASE_URL nếu cần dùng backend khác. Mặc định app sử dụng backend production của LockIn.

## APK Android release trên Windows

Đặt `ANDROID_HOME` trỏ tới Android SDK và `JAVA_HOME` trỏ tới JDK trước khi build. Chạy các lệnh sau trong PowerShell tại thư mục dự án.

```powershell
npm ci
npm run build:apk
```

Script tạo lại thư mục `android/` bằng Expo Prebuild, sau đó chạy Gradle `assembleRelease` với tối đa 2 worker. Cấu hình CNG giới hạn độ dài đường dẫn object của CMake trên Windows. APK dùng debug keystore của mẫu Expo để cài thử và mặc định kết nối `https://lockin-backend-mgme.onrender.com`. Chế độ mock chỉ dùng khi chạy Metro ở chế độ phát triển.

Nếu Ninja vẫn báo đường dẫn dài hơn 260 ký tự, chạy build từ một đường dẫn ngắn trên cùng ổ đĩa với dự án. Ví dụ, từ thư mục dự án trên ổ C, tạo junction mới rồi chạy lại script.

```powershell
New-Item -ItemType Junction -Path C:\lf7 -Target (Get-Location).Path -ErrorAction Stop
Set-Location C:\lf7
npm run build:apk
```

File APK nằm tại `android/app/build/outputs/apk/release/app-release.apk`. Cài lên máy ảo đang chạy bằng `adb install -r android/app/build/outputs/apk/release/app-release.apk`. Nếu có nhiều thiết bị, dùng thêm `adb -s <serial>` cho máy ảo cần cài.

## Lịch với dữ liệu mẫu trên Android

Mở máy ảo Pixel_8 và chạy trong PowerShell từ thư mục dự án sau khi cài dependencies.

```powershell
$env:EXPO_PUBLIC_MOCK = '1'
npx expo start --android --go --localhost --port 8083
```

Metro dùng phiên Minh An trong bộ nhớ và chặn các yêu cầu API của app. Đồng hồ mẫu bắt đầu lúc 15:20 ngày 12/11/2026 theo giờ Việt Nam. Có thể tạo, sửa, hủy, gửi lại lời mời, điểm danh và báo kết quả. Không có email thật được gửi. Tải lại toàn bộ app để đặt lại dữ liệu, phiên SecureStore thật vẫn được giữ nguyên.

Để thử đăng nhập từ đầu, đặt `EXPO_PUBLIC_MOCK_SIGNED_OUT=1` trong `.env.local`. App mở ở màn đăng nhập, mã nào gồm 6 số cũng được nhận trừ `000000` (báo sai mã), sau đó app hỏi tên. Mock cũng xử lý đổi tên trong Hồ sơ và đăng xuất.

Dán `lockin://invite/toeic` từ Lịch để xem, nhận hoặc từ chối lời mời mẫu. Tab Lịch sử có sẵn buổi đã báo kết quả để thử tìm, lọc và mở chi tiết. Các luồng này dùng chung mock trong Metro.

Để thử buổi Giải tích 2 (id `1`), đặt `EXPO_PUBLIC_MOCK_NOW=2026-11-12T19:28:00+07:00` trong `.env.local` rồi tải lại app. Đồng hồ chạy tiếp từ mốc đã chọn. Thay giờ bằng 19:20 để xem nút chưa mở, 19:28 để điểm danh đúng giờ hoặc 19:40 để thử điểm danh trễ. Khi khởi động từ 19:45, Minh An đã điểm danh lúc 19:28 nên có thể rời sớm. Từ 21:00, mở `/commitments/1` để báo học xong. Xóa dòng này để trở lại giờ mặc định.

Mock trả lỗi mạng khi máy ảo mất mạng, như backend thật. Tắt mạng bằng `adb shell svc wifi disable` và `adb shell svc data disable` để xem banner offline, dữ liệu đã tải và sheet "Gửi không được". Bật lại bằng `enable`. Để giả Render đang ngủ, đặt `EXPO_PUBLIC_MOCK_DELAY_MS=8000` trước khi chạy Metro. Mọi yêu cầu mock trễ 8 giây và màn Lịch hiện "Đang kết nối máy chủ…". Mở `/commitments/999` để xem màn "Không tìm thấy buổi học".

Để dùng lại backend thật, dừng Metro, chạy `Remove-Item Env:EXPO_PUBLIC_MOCK` rồi khởi động lại Metro. Chỉ bật mock trong môi trường phát triển.

## API

- `npm run gen:api` cập nhật kiểu dữ liệu từ OpenAPI production.
- `npx tsx scripts/smoke.ts` kiểm tra health và gửi yêu cầu OTP đến email smoke test.
- Màn đăng nhập có thể lưu kết quả `verifyOtp` bằng `saveSession`. Khi đăng xuất, gọi `logout` và `clearAll` để xóa phiên và cache.
- Khi gửi mutation, tạo key bằng `createIdempotencyKey` và giữ lại key đó nếu người dùng thử lại cùng yêu cầu.

TypeScript 5.9 đáp ứng peer dependency của openapi-typescript 7.13 và bật strict mode.
