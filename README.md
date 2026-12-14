# Options QuantLab — v0.4 Cyber

Options QuantLab là website tĩnh phục vụ học Options, Volatility và Quant Finance. Bản v0.4 được thiết kế lại theo phong cách cyber terminal, chuẩn hóa hiển thị công thức và đóng gói để triển khai trực tiếp trên GitHub Pages.

## Chạy bằng GitHub Pages

Không cần Node.js, Python, backend, API key hay bước build.

1. Tạo một GitHub repository mới.
2. Giải nén ZIP và đưa **toàn bộ nội dung bên trong ZIP** vào thư mục gốc của repository. `index.html`, `styles.css`, `app.js`, `course-data.js`, `.nojekyll` và thư mục `assets/` phải nằm cùng cấp như trong gói phát hành. Đừng upload cả thư mục `Options_QuantLab` thành một thư mục con.
3. Mở **Settings → Pages**.
4. Trong **Build and deployment**, chọn **Deploy from a branch**.
5. Chọn branch `main`, thư mục `/(root)`, rồi nhấn **Save**.
6. Sau khi GitHub Pages triển khai xong, mở địa chỉ dạng `https://<username>.github.io/<repository>/`.

`.nojekyll` đã được thêm sẵn. Tất cả đường dẫn CSS, JavaScript, MathJax, PDF, notebook và dữ liệu đều dùng đường dẫn tương đối, nên website hoạt động cả khi repository được host dưới đường dẫn con `/<repository>/`.

## Chạy thử trên Windows

1. Giải nén ZIP vào một thư mục bình thường.
2. Double-click `run-local.bat`.
3. Website mở tại `http://127.0.0.1:8010/`. Kiểm tra badge trên thanh đầu trang hiển thị `v0.4 · CYBER`.

Chế độ chạy local dùng Python 3 để tạo static server. Khi chạy trên GitHub Pages, không cần cài Python.

## Nội dung chính

- 33 chương giáo trình và liên kết tới 33 PDF gốc.
- 6 tài liệu PDF bổ sung/đính chính, 7 Jupyter notebooks và bộ dữ liệu capstone tổng hợp.
- Mục tiêu học tập, tiến độ cá nhân, tìm chương, mục lục trong bài và glossary có thể tìm kiếm.
- Quant Lab mô phỏng payoff/P&L, strike & moneyness, Black-76 pricing/Greeks và volatility surface tổng hợp.
- MathJax SVG được đóng gói cục bộ trong `assets/mathjax/`; công thức không cần tải MathJax từ CDN.
- Tiến độ học và lựa chọn GC/NQ được lưu ở local browser storage. Không có tài khoản hoặc database từ xa.

## Thay đổi ở v0.4

- Thiết kế lại giao diện theo phong cách cyber terminal: nền tối, lưới kỹ thuật, điểm nhấn neon cyan/violet, thẻ công thức tối, trạng thái hover/focus và bố cục responsive.
- Tách những đoạn giải thích bị PDF extraction cắt ngang khỏi khối công thức; ghép lại câu, ví dụ và phép tính để không render tiếng Việt như biến toán học.
- Chuẩn hóa căn lồng nhau, phân số, chỉ số, số mũ, ký hiệu Greek, đạo hàm bậc nhất/bậc hai và dấu prime.
- Rà soát lại các nhóm công thức trọng yếu: payoff, Greeks/Taylor, BSM, forward/carry, Black-76, Newton IV, SVI/SSVI, Breeden–Litzenberger, forward variance, Gamma–Theta P&L, variance/VIX và cấu trúc vanilla.
- Đối chiếu điều kiện calendar/butterfly của SSVI với tài liệu đính chính 25A trong gói gốc. Chi tiết nằm trong `FORMULA_AUDIT_v0.4.md`.
- Thêm `.nojekyll`, favicon, cache version v0.4 và hướng dẫn GitHub Pages.

## Phạm vi và giới hạn

- Không có live options feed, kết nối broker, đặt lệnh, dữ liệu OI realtime hoặc database online.
- Giá/volatility trong Quant Lab và dữ liệu capstone là dữ liệu minh họa/tổng hợp, không phải báo giá thị trường.
- Volatility surface lab là mô phỏng, chưa phải engine calibration SVI/SSVI production và không tự chứng minh arbitrage-free.
- Nội dung chương được trích xuất từ PDF được cung cấp; hình/bảng phức tạp vẫn có trong PDF gốc được liên kết ở từng chương.
- Công thức trong website nhằm hỗ trợ học tập. Với nghiên cứu thực tế, cần xác định lại convention, đơn vị, điều kiện regularity, dữ liệu đầu vào và nguồn học thuật tương ứng.

## Cấu trúc dự án

- `index.html` — trang entry point.
- `styles.css` — giao diện cyber, responsive và theme.
- `app.js` — điều hướng, render công thức, local progress và simulator.
- `course-data.js` — dữ liệu 33 chương, glossary và metadata.
- `assets/docs/` — PDF gốc và tài liệu bổ sung.
- `assets/notebooks/` — 7 notebook Jupyter.
- `assets/data/` — CSV capstone tổng hợp và data dictionary.
- `assets/mathjax/` — MathJax SVG local cùng license.
- `.nojekyll` — tắt xử lý Jekyll cho GitHub Pages.

## Chỉnh sửa dự án

Chỉnh `app.js`, `styles.css` hoặc `course-data.js`, sau đó refresh website. Không cần bundler, package install hay build step. Khi cập nhật lên GitHub, commit và push các thay đổi để Pages tự triển khai lại.
