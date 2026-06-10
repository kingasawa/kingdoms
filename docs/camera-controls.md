# Camera Controls — Behavior Notes

City-builder style isometric camera. Source:
- `src/components/camera/CityCamera.tsx` — applies the camera each frame
- `src/app/index.tsx` — gesture handling (`panBy`, PanResponder, web fallbacks)

## Intended behavior (do not flip without updating this note)

### Pan — **grab style** (the map follows the cursor/finger)
- Rê chuột / kéo **sang trái → bản đồ đi sang trái**
- Rê chuột / kéo **sang phải → bản đồ đi sang phải**
- Tức là điểm đang "nắm" bám theo con trỏ, giống Google Maps / city-builder hiện đại.
- Dọc giữ nguyên (kéo xuống → bản đồ xuống).
- Implemented in `panBy()`. **Trục ngang phải `dx = -dx`** để khớp với trục dọc
  (vốn đã đúng grab-style). Bỏ dòng này ra → trái/phải bị ngược.
- **Mượt từ điểm chạm — dùng `gs.dx/gs.dy` (KHÔNG dùng `gs.moveX/x0`):**
  pan tính delta = `gs.dx − st.dx0` (cumulative translation, luôn bắt đầu từ 0, đáng tin),
  `st.dx0` cập nhật mỗi frame. KHÔNG dùng toạ độ tuyệt đối `moveX`/`x0` (có thể 0/cũ →
  nhảy 1 phát) và KHÔNG bỏ frame đầu (sẽ làm bản đồ lệch khỏi ngón). `st.dx0` re-baseline
  mỗi khi đổi số ngón chạm để tránh nhảy lúc pinch.

### Rotation — yaw, **chỉ 4 góc** (nút UI)
- **Twist gesture đã bỏ.** Xoay chỉ qua **nút ⟳** (`rotateStep` trong `index.tsx`): mỗi lần
  +90° (`ROT_STEP = π/2`), chuyển mượt giữa 4 hướng cố định (45°, 135°, 225°, 315°).
- `yawGoal` giữ góc đích đã snap; `animateRef` tween `yaw.current` tới đó.
- Khóa hoàn toàn pitch **30°** (kiểu Township), không nghiêng dọc/lật/roll.

### Zoom
- **Nút +/−** (`toggleZoom`): 2 mức — `ZOOM_NEAR = 9` (zoom vào) ↔ `ZOOM_FAR = ZOOM_MAX = 20`
  (trở lại như cũ), chuyển mượt. Icon đổi `+`/`−` theo trạng thái `zoomedIn`.
- Vẫn giữ pinch (2 ngón) / cuộn chuột (desktop) để zoom tự do.
- Giới hạn distance: **6 (gần nhất) → 20 (xa nhất)**, default **20** (mở ra = zoom xa nhất → lúc load chỉ zoom vào được, zoom vào rồi mới zoom ra lại).
- Camera dùng **FOV 28** (hẹp, gần orthographic kiểu Township) → lùi xa, ít méo phối cảnh.

### Nút UI overlay
- Đặt góc dưới-phải (`styles.controls`), container `pointerEvents="box-none"` để chỉ nút
  bắt chạm, phần còn lại lọt xuống pan responder.
- Tween dùng `requestAnimationFrame` (`animateRef`, `ANIM_MS=320`), mutate trực tiếp
  `yaw/distance.current` → `CityCamera` đọc mỗi frame nên thấy ngay. Huỷ raf khi unmount.

### Pan bounds — **động theo zoom**
- `target` bị clamp trong một hộp **co giãn theo distance** (`clampTarget()` trong `index.tsx`):
  `bound = max(0, BOUND_X − distance × PAN_BOUND_K)`, với `PAN_BOUND_K = 0.3` (giữ nhẹ).
- Hệ quả: zoom càng xa → pan càng ít; nhưng `K=0.3` đủ nhẹ để bound **không bao giờ về 0**
  trong dải zoom [6, 20] (ở ZOOM_MAX vẫn pan được ~±4) → camera không bao giờ bị "đơ".
  ⚠️ Đừng tăng K tới mức `BOUND_X − ZOOM_MAX×K ≤ 0` (vd 0.5) — sẽ khoá cứng pan lúc load.
- Mục đích: hạn chế kéo màn hình ra xa map, nhưng vẫn luôn di chuyển được.
- `clampTarget()` được gọi sau mỗi lần đổi zoom (pinch + wheel) để khi zoom ra, target tự co lại.

## Lịch sử chỉnh
- Chốt cuối: **grab-style** (bản đồ theo con trỏ). Trục ngang cần `dx = -dx` để khớp
  trục dọc. Đây là chuẩn cuối — kiểm bằng tay: rê phải thì bản đồ phải sang phải.
