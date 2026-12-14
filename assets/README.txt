OPTIONS & QUANT FINANCE - BỘ BỔ SUNG CHƯƠNG 21-33

Gói gồm:
- 00_Ra_soat_20_chuong_goc.pdf: bảng đối chiếu nội dung từng chương cũ và phần còn thiếu.
- 21-33: 13 PDF bổ sung, mỗi chương có mục tiêu, lý thuyết, công thức, ví dụ, lab, bài tập/đáp án, glossary và references.
- notebooks: 1 case xuyên suốt Chương 1–20; 5 notebook Python thực hành riêng cho Chương 7, 11, 14, 15, 17; và 1 notebook capstone Chương 33 (tổng 7 notebook).
- data/capstone_synthetic_iv_rv.csv: dữ liệu tổng hợp synthetic; không phải dữ liệu thị trường thật.
- data/DATA_DICTIONARY.txt: giải thích cột dữ liệu và thời điểm target.

THỨ TỰ HỌC GỢI Ý
A. Rà soát 20 chương cũ bằng audit PDF.
B. Chạy 00_Throughline_Example_Ch01_20.ipynb để nối kiến thức Chương 1–20; tiếp theo chạy các notebook Ch07, Ch11, Ch14, Ch15, Ch17.
C. Học Ch21-32 theo thứ tự, chạy notebook tương ứng khi có.
D. Hoàn thành Ch33 capstone và viết research memo.

LƯU Ý AN TOÀN VÀ PHẠM VI
- Toàn bộ ví dụ là học thuật/mô phỏng, không phải lời khuyên đầu tư.
- Không có kết nối broker, không gửi lệnh, không yêu cầu nạp tiền hoặc dùng đòn bẩy.
- SVI/SSVI numerical checks trên grid không phải chứng minh arbitrage-free trên mọi miền. Đọc theorem gốc và kiểm tra assumptions.
- Notebook cần Python 3.10+ và các package: numpy, pandas, scipy, matplotlib, scikit-learn. Có thể chạy trong Jupyter/Colab; đặt thư mục data cạnh notebooks theo cấu trúc gói.
- Dataset capstone được tạo synthetic với seed cố định; kết quả trên dữ liệu này không xác nhận predictive edge ngoài thị trường thật.

Ghi chú: 20 PDF gốc được giữ nguyên như bản đã giao; audit nêu rõ chúng là nội dung nền tảng cô đọng, không phải bản thực hành hoàn chỉnh.

CHAPTER 30 UPDATE
Chapter 30 includes a two-page appendix distinguishing VIX Index, VX futures, VIX/VIXW options, and options on VX futures, and explaining SOQ vs intraday spot VIX. Product specifications checked against Cboe sources accessed 2026-12-14; confirm effective specifications again for any real historical dataset.


REVISION 2026-12-14
- Added 25A technical correction for SSVI calendar/butterfly conditions.
- Patched notebook 02 to test Gatheral-Jacquier Theorem 4.1 calendar derivative bounds and Theorem 4.2 butterfly sufficient conditions.
- Patched notebook 03 with explicit CRR-vs-BSM convergence and Monte Carlo error/CI tables.
- Expanded Heston lab with calibration workflow, LSV and rough-volatility concepts.
- Added appendices for FX conventions/operational risks and real-data capstone methodology.

REVISION 2 — 2026-12-14
- Ch25 now appends a formal SSVI erratum correcting the calendar/butterfly theorem conditions.
- Notebook 02 corrected and executed; notebook 03 now prints CRR-vs-BSM and Monte Carlo convergence/error tables.
- Notebook 04 expanded with Heston calibration workflow, LSV and rough-volatility notes.
- Added FX/operational appendix, Heston/LSV/rough-vol appendix, and real-data capstone sourcing/cleaning appendix.

REVISION 2 — 2026-12-14
- Ch25 now appends a formal SSVI erratum correcting the calendar/butterfly theorem conditions.
- Notebook 02 corrected and executed; notebook 03 now prints CRR-vs-BSM and Monte Carlo convergence/error tables.
- Notebook 04 expanded with Heston calibration workflow, LSV and rough-volatility notes.
- Added FX/operational appendix, Heston/LSV/rough-vol appendix, and real-data capstone sourcing/cleaning appendix.

REVISION 3 (CHUONG 25)
- Chuong 25 duoc dung lai: than chuong nay ghi dung dieu kien SSVI theo Gatheral & Jacquier (2014):
  calendar = Theorem 4.1 (d_t theta_t >= 0 va 0 <= d_theta[theta*phi(theta)] <= [(1+sqrt(1-rho^2))/rho^2]*phi(theta));
  butterfly = Theorem 4.2 (dieu kien du).
  Da bo dieu kien sai "phi khong tang" khoi than chuong va hop cong thuc; bo doan dinh chinh bi lap; them vi du power-law va bai tap 6-7.
- 25A_Dinh_chinh_SSVI_Calendar_Butterfly.pdf duoc giu lai nhu ghi chep lich su dinh chinh.
