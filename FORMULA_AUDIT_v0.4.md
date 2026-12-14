# Formula audit — Options QuantLab v0.4

## Phạm vi rà soát

Rà soát cấu trúc dữ liệu công thức của cả 33 chương, luồng tách nội dung PDF thành prose/equation, bộ chuyển đổi ký hiệu sang TeX và các nhóm công thức trọng yếu. Các biểu thức hiển thị được sinh từ dữ liệu giáo trình đã được kiểm tra cú pháp bằng MathJax TeX/AMS. Kết quả xác nhận bộ hiển thị biên dịch được; đây không phải chứng minh toán học độc lập cho mọi mô hình hoặc mọi giả định của giáo trình.

## Lỗi hiển thị đã sửa

- Ghép lại câu và ví dụ bị cắt ở ranh giới trang/dòng PDF, tránh để phần cuối câu tiếng Việt bị đẩy vào MathJax như biến toán học.
- Ví dụ số học call/put chương 2 được gom vào một cụm công thức riêng; mảnh trích xuất lặp lại từ PDF được bỏ qua để tránh hiển thị trùng hoặc đưa câu văn vào TeX.
- Chuyển các khối giải thích dài sang paragraph và giữ phương trình thuần ở khối công thức riêng.
- Sửa ví dụ Taylor/Greeks chương 4: `0.45 + 0.015 − 0.04 + 0.24 = 0.665`, với Delta=0.45, Gamma=0.03, Theta=−0.04/ngày, Vega=0.12 cho mỗi volatility point, `ΔS=1`, `Δt=1 ngày`, `Δσ=2 điểm`. Đây là xấp xỉ cục bộ, chưa nhân multiplier.
- Khôi phục bước Newton chương 23: `σ_new = 0.20 − (4.80−5.00)/18 ≈ 0.21111`, tức xấp xỉ 21.11% khi Vega tính cho mỗi 1.00 volatility.
- Khôi phục ví dụ forward variance chương 27: `W1=0.0100`, `W2=0.0363`, forward variance `0.0526`, forward volatility xấp xỉ `22.91%`.
- Làm rõ phép tính finite-difference density chương 26, công thức delta-hedged P&L chương 29, variance/VIX chương 30 và payoff ví dụ chương 32.

## Kiểm tra nội dung SVI/SSVI

Đã đối chiếu chương 25 với tài liệu đính chính `assets/docs/25A_Dinh_chinh_SSVI_Calendar_Butterfly.pdf` trong gói đính kèm.

- Định nghĩa `q(θ)=θφ(θ)`.
- Điều kiện calendar theo Theorem 4.1 được trình bày dưới dạng `∂t θ_t ≥ 0` và `0 ≤ q′(θ) ≤ [(1+√(1−ρ²))/ρ²]φ(θ)` với mọi `θ>0`; khi `ρ=0`, cận trên được hiểu theo giới hạn là `+∞`.
- Không thay điều kiện trên bằng mệnh đề `φ′(θ)≤0`; mệnh đề này không phải điều kiện của định lý được dẫn trong tài liệu đính chính.
- Điều kiện butterfly đủ của Theorem 4.2 được giữ riêng: `θφ(θ)(1+|ρ|)<4` và `θφ(θ)^2(1+|ρ|)≤4` với miền áp dụng tương ứng.
- Công thức density check `g(k)≥0` được phân biệt với hai điều kiện đủ SSVI nói trên.

## Chuẩn hóa MathJax

Bộ chuyển đổi đã được cải thiện cho:

- Căn có dấu ngoặc vuông/tròn và biểu thức căn lồng nhau.
- Phân số, số mũ, chỉ số và ký hiệu Greek.
- Đạo hàm `∂C/∂K`, `∂²C/∂K²`, `∂t θ_t`, `∂θ[θφ(θ)]` và các Greek sensitivities.
- Dấu prime/double-prime như `w′(k)` và `w″(k)` mà không nhầm với phép chia.

## Giới hạn còn lại

- Các mô hình như SVI/SSVI, Heston, Dupire, SABR và model-free variance luôn phụ thuộc giả định, convention, miền áp dụng, dữ liệu đồng bộ và regularity conditions. Website không thay thế việc đọc nguồn gốc hoặc kiểm tra implementation.
- Quant Lab vẫn là mô phỏng giáo dục; chưa có data feed, calibration engine production, arbitrage diagnostics toàn diện hoặc broker integration.
- Browser end-to-end screenshot test chưa hoàn tất trong môi trường build này. Cần mở trang sau khi triển khai lên repository GitHub Pages thực tế để xác nhận giao diện trên desktop/mobile.
