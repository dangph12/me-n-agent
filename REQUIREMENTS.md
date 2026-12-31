# Yêu cầu môi trường và thư viện

Nguồn chuẩn để cài đặt là `frontend/package.json` và `frontend/pnpm-lock.yaml`. File này chỉ để tra cứu; khi thêm, xoá hoặc nâng cấp thư viện, hãy cập nhật lại bảng tương ứng.

## Môi trường

| Công cụ | Yêu cầu | Ghi chú |
|---|---|---|
| Node.js | `^22.18.0` hoặc `>=24.11.0` | Mức cao nhất mà các gói đòi hỏi (Babel 8) |
| pnpm | Đọc được lockfile v9 | Đã kiểm chứng với 12.31.0 |
| Git | Không ràng buộc phiên bản | Lefthook cài hook pre-commit và pre-push khi chạy `pnpm install` |
| Hệ điều hành | Windows hoặc macOS | Đã kiểm chứng trên Windows 11 |

## Biến môi trường

Khai báo trong `frontend/.env`.

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `VITE_API_URL` | Không | Địa chỉ backend. Khi không khai báo, ứng dụng dùng `http://localhost:3001`. Không để giá trị rỗng, vì chuỗi rỗng không kích hoạt địa chỉ mặc định |

## Cài đặt và chạy

Chạy từ thư mục gốc của repo:

```sh
npm install -g pnpm
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend dev
```

Ứng dụng chạy tại <http://localhost:5173>.

## Thư viện frontend

Cột "Đã khoá" là phiên bản được cài theo `pnpm-lock.yaml`.

### Khi chạy ứng dụng (`dependencies`)

| Thư viện | Khai báo | Đã khoá | Mục đích |
|---|---|---|---|
| `react` | `^19.3.1` | 19.3.1 | Thư viện giao diện |
| `react-dom` | `^19.3.1` | 19.3.1 | Kết xuất React ra trình duyệt |
| `@mantine/core` | `^9.9.3` | 9.9.3 | Bộ component giao diện |
| `@mantine/hooks` | `^9.9.3` | 9.9.3 | Hook tiện ích |
| `@mantine/form` | `^9.9.3` | 9.9.3 | Quản lý biểu mẫu |
| `@mantine/dates` | `^9.9.3` | 9.9.3 | Lịch và chọn ngày giờ |
| `@mantine/charts` | `9.9.3` | 9.9.3 | Biểu đồ |
| `@mantine/dropzone` | `^9.9.3` | 9.9.3 | Kéo thả tệp |
| `@mantine/modals` | `^9.9.3` | 9.9.3 | Hộp thoại |
| `@mantine/notifications` | `^9.9.3` | 9.9.3 | Thông báo |
| `@mantine/nprogress` | `^9.9.3` | 9.9.3 | Thanh tiến trình chuyển trang |
| `@mantine/tiptap` | `^9.9.3` | 9.9.3 | Trình soạn thảo văn bản |
| `@tiptap/react` | `^3.35.3` | 3.35.3 | Tiptap cho React |
| `@tiptap/pm` | `^3.35.3` | 3.35.3 | Lõi ProseMirror của Tiptap |
| `@tiptap/starter-kit` | `^3.35.3` | 3.35.3 | Bộ tiện ích mở rộng cơ bản của Tiptap |
| `@tiptap/extension-link` | `^3.35.3` | 3.35.3 | Liên kết trong Tiptap |
| `@tabler/icons-react` | `^3.62.0` | 3.62.0 | Biểu tượng |
| `@tanstack/react-router` | `^1.172.1` | 1.172.1 | Điều hướng trang |
| `@tanstack/react-query` | `^5.108.11` | 5.108.11 | Tải và lưu đệm dữ liệu từ máy chủ |
| `ky` | `^2.3.0` | 2.3.0 | Gọi HTTP |
| `zustand` | `^5.1.1` | 5.1.1 | Quản lý trạng thái phía client |
| `recharts` | `^3.11.3` | 3.11.3 | Nền tảng của `@mantine/charts` |
| `dayjs` | `^1.11.23` | 1.11.23 | Xử lý ngày giờ |

### Khi phát triển (`devDependencies`)

| Thư viện | Khai báo | Đã khoá | Mục đích |
|---|---|---|---|
| `vite` | `^8.4.5` | 8.4.6 | Dev server và build |
| `@vitejs/plugin-react` | `^6.3.1` | 6.4.0 | Hỗ trợ React cho Vite |
| `@tanstack/router-plugin` | `^1.170.3` | 1.170.3 | Tự sinh `routeTree.gen.ts` |
| `typescript` | `~7.1.2` | 7.1.2 | Kiểm tra kiểu |
| `tsrs` | `^7.1.0` | 7.1.0 | Bản Rust của trình biên dịch TypeScript |
| `@babel/core` | `^8.1.9` | 8.1.9 | Chạy plugin Babel |
| `@rolldown/plugin-babel` | `^0.3.2` | 0.3.2 | Tích hợp Babel vào Vite |
| `babel-plugin-react-compiler` | `^1.0.0` | 1.0.0 | React Compiler |
| `oxlint` | `^1.98.0` | 1.99.0 | Lint |
| `oxfmt` | `^0.84.0` | 0.84.0 | Định dạng mã |
| `lefthook` | `^2.3.3` | 2.3.3 | Quản lý Git hook |
| `postcss` | `^8.5.35` | 8.5.35 | Xử lý CSS |
| `postcss-preset-mantine` | `^1.18.0` | 1.18.0 | Cấu hình PostCSS cho Mantine |
| `postcss-simple-vars` | `^7.0.1` | 7.0.1 | Biến trong PostCSS |
| `@types/node` | `^26.6.12` | 26.6.12 | Kiểu dữ liệu cho Node.js |
| `@types/react` | `^19.3.4` | 19.3.4 | Kiểu dữ liệu cho React |
| `@types/react-dom` | `^19.3.0` | 19.3.0 | Kiểu dữ liệu cho React DOM |
| `@types/babel__core` | `^7.20.5` | 7.20.5 | Kiểu dữ liệu cho Babel |

## Backend

Chưa có mã nguồn nên chưa có yêu cầu.
