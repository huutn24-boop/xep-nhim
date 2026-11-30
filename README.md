# Xếp Nhím

Trò chơi ghép ba quân (Triple Match) từ **Màn 1 đến vô hạn (1 → ∞)** với **Sảnh chính chọn màn**, độ khó tăng dần (**Dễ → Trung bình → Khó → Siêu khó → Ác mộng → Vô tận**) và **18 hình dạng bàn chơi** khác nhau (Hình Vuông, Hình Tròn, Trái Tim, Dấu X, Chữ V, Kim Cương, Ngôi Sao, Bông Hoa, Cánh Bướm, Chữ Thập, Đồng Hồ Cát, Vương Miện, Mũi Tên, Vô Cực ∞, Mặt Trăng, Xoắn Ốc, Kim Tự Tháp, Mặt Nhím). Không cần cài thư viện hay chạy bước build.

## Chơi trực tuyến

Mở [Xếp Nhím](https://huutn24-boop.github.io/xep-nhim/).

Các hình ảnh quân Nhím đã được tách nền, làm sắc nét và chuẩn hóa trong `assets/tiles/`, kết hợp thêm các sticker khu rừng cho các màn độ khó cao. Từ Màn 25, chín sticker cảm xúc mới lần lượt xuất hiện trong bộ quân.

## Sảnh & Bậc màn chơi

- **Sảnh chính:** Hiển thị lời chào, thống kê màn đã hoàn thành, kỷ lục điểm và nút **▶ Bắt đầu**.
- **Màn chọn bậc màn (sau khi ấn Bắt đầu):** Hiển thị các bậc màn từ `1 → ∞` kèm trạng thái rõ ràng mà không làm lộ hình dạng màn chưa chơi:
  - **Đã qua (`✓`):** Màn đã hoàn thành, hiện rõ hình dạng đã mở khóa và có thể bấm chơi lại.
  - **Đang mở (`▶`):** Màn tiếp theo sẵn sàng để bắt đầu (giữ bí ẩn hình dạng cho tới khi vào chơi).
  - **Đã thử (`🕒`):** Màn đã từng vào chơi nhưng chưa hoàn thành.
  - **Chưa chơi (`🔒`):** Các màn chưa mở khóa, hiển thị ở trạng thái bí ẩn (`?`).
- **Lọc theo bậc độ khó:** Xem tiến độ theo **Dễ**, **Trung bình**, **Khó**, **Siêu khó**, **Ác mộng**.

## Chơi game

Mở `index.html` bằng trình duyệt. Các quân không bị quân ở lớp trên che phủ mới bấm được; dọn lớp trên để mở các quân phía dưới. Ghép đủ 3 quân giống nhau để xóa chúng khỏi khay và tạo **Combo** cộng điểm thưởng. Nếu khay đầy trước khi dọn sạch bàn chơi, ván chơi kết thúc.

- **Về sảnh (`🏠`):** Quay lại sảnh xem các bậc màn đã chơi và chưa chơi.
- **Hoàn tác (`Z`):** Quay lại nước đi trước (giữ lại cả trạng thái điểm và combo).
- **Gợi ý (`H`):** Làm nổi bật quân nên chọn tiếp theo.
- **Xáo quân (`S`):** Xáo trộn lại biểu tượng các quân còn trên bàn.
- **Thêm ô (`E`):** Mở rộng khay thêm 1 ô (từ 7 lên 8 ô trên cùng một hàng).
- **Chơi lại (`R`):** Bắt đầu lại màn hiện tại.
- **Âm thanh (`M`):** Bật/tắt hiệu ứng âm thanh.
