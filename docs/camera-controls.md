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

### Rotation — yaw only
- 2 ngón xoáy (twist) trên thiết bị cảm ứng → xoay ngang theo góc ngón.
- Desktop: **Shift + kéo ngang** để xoay (hiện dùng `- dx` cho khớp cảm giác).
- Khóa hoàn toàn: pitch cố định 35°, không nghiêng dọc, không lật, không roll.

### Zoom
- Pinch (2 ngón) trên cảm ứng; cuộn chuột trên desktop.
- Giới hạn distance: **10 (gần nhất) → 40 (xa nhất)**.

### Pan bounds
- `target` bị `clamp` trong nửa kích thước map (`BOUND_X`, `BOUND_Z`) để không pan ra ngoài bản đồ.

## Lịch sử chỉnh
- Chốt cuối: **grab-style** (bản đồ theo con trỏ). Trục ngang cần `dx = -dx` để khớp
  trục dọc. Đây là chuẩn cuối — kiểm bằng tay: rê phải thì bản đồ phải sang phải.
