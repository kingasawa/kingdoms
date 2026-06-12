# Scaling & Architecture Roadmap — Genesis of Kingdoms

> Tài liệu "nguồn sự thật" cho hướng mở rộng map + công trình + hiệu năng.
> Khi có yêu cầu phát triển tiếp (map to hơn, thêm công trình, animation, tối ưu
> nóng máy), **đọc file này trước** rồi mới đề xuất / implement, để giữ nhất quán.
>
> Liên quan: `docs/camera-controls.md`, `src/app/index.tsx`, `src/components/tiles/GrassMap.tsx`.

---

## 0. Bối cảnh & mục tiêu

- Game city-builder kiểu **Township**: camera isometric cố định, góc nghiêng thấp, FOV hẹp.
- Render bằng `@react-three/fiber/native` (expo-gl) → **không** chạy đúng trên web preview;
  luôn verify trên Expo (device/simulator), không screenshot bằng preview tool.
- Ràng buộc GPU/pin (xem `CLAUDE.md`): trước khi thêm bất kỳ tính năng UI tốn GPU
  (animation vòng lặp, shader, render nhiều tile real-time...) **phải hỏi user trước**,
  nêu rõ tính năng, lý do tốn GPU, và phương án nhẹ hơn.

---

## 1. Trạng thái hiện tại (chốt tại thời điểm viết)

### Camera (`CityCamera.tsx` + `index.tsx`)
- Perspective camera, **FOV 28**, `near 0.1`, `far 300`.
- **PITCH 30°** (góc nghiêng thấp kiểu Township), yaw mặc định 45°.
- Zoom distance: **6 (gần) → 20 (xa)**, default **20** (load ở xa nhất, chỉ zoom vào được trước). Nền trời `SKY_COLOR #aadcf0` (fog đã bỏ).
- Pan giới hạn **động theo zoom** (`clampTarget`, `PAN_BOUND_K=0.3`, giữ nhẹ để không khoá cứng lúc load): zoom xa → pan ít, vẫn luôn di chuyển được.
- **`frameloop="demand"` ĐÃ BẬT** (nguồn nóng #1 đã xử lý): chỉ render khi pan/zoom/xoay;
  đứng yên GPU ngủ → mát, hết lag do throttle. `invalidate()` được gọi trong `clampTarget`
  + `animateRef` (bắc cầu qua `CanvasBridge`). An toàn vì scene không còn animation nền.
  ⚠️ Nếu sau này thêm animation liên tục (nước, khói, nhân vật) → phải `invalidate()` mỗi
  frame cho vùng đó hoặc chuyển adaptive (xem §2 nguồn 1).
- Pan grab-style (map theo con trỏ), pinch zoom, twist/Shift-drag để xoay yaw.

### Terrain (`GrassMap.tsx`)
- Map hiện tại: **20 × 20 tile** (`MAP_COLS`/`MAP_ROWS` trong `index.tsx`).
- Mỗi tile = 3 khối `WavyBox` (grass cap + light dirt + dark dirt), màu bake vào vertex.
- **`WAVE.segments = 1`** → tile phẳng (đã tắt gợn sóng).
- **Shadow đã TẮT** (bỏ `shadows` trên Canvas, bỏ `castShadow`/`receiveShadow`).
- Toàn bộ tile được **merge thành 1 mesh / 1 draw call** qua `mergeGeos`.
- **Background tĩnh** (`components/scenery/Background.tsx`): vòm trời gradient + nền đất
  **plane loang lổ** (cỏ/đất/đá qua vertex-color theo noise, `buildGroundGeo`) để hoà với
  cảnh, không còn mảng phẳng một màu. Không animation → nhẹ. (Đã bỏ vành đai đồi/núi.)
- **Cây thông — 5 biến thể, TẤT CẢ instanced** (`components/scenery/InstancedPines.tsx`):
  5 silhouette (Tall/Wide/Young/Old/Bent) — thân dày, tán nhiều tầng biến dạng (nón wobble
  bất đối xứng), 5 tông xanh, có lean. Mỗi cây gán biến thể ngẫu nhiên; render 1 InstancedMesh
  / biến thể → **≤ 5 draw call cho TOÀN BỘ cây**. Dùng chung cho:
  - **rừng thông** `components/scenery/PineForest.tsx`: 1 blob 45 ô liền kề
    (`buildConnectedCells`), **tự đặt trong map** qua `bound` (anchor bị kẹp
    `bound - extent`, nên KHÔNG tràn mép map). **Không** dùng hệ 8 điểm cạnh — hệ
    đó chỉ dành cho mỏ đá/vàng (`EDGE_POINTS` trong `index.tsx`).
  Đây là mẫu instancing đúng hướng roadmap — dùng lại khi cần nhiều cây/công trình lặp.
  - **Sống động:** lá cây đung đưa bằng **vertex shader** (`onBeforeCompile`, uniform `uTime`,
    lệch pha theo `instanceMatrix` từng cây) + **baked AO** (đáy tối dần) cho chiều sâu.
    Driver `<PineSway/>` advance `uTime` và `invalidate()` ở **~30fps** (giữ `frameloop="demand"`,
    sống động mà ~nửa điện so với 60fps). Mines KHÔNG sway (material riêng).

### Hướng "1 góc + sống động" (đang theo)
- Mục tiêu: camera góc cố định, bù lại bằng **chuyển động rẻ** cho cảnh "sống" (đẹp hơn xoay-tĩnh).
- Quy tắc chuyển động: chỉ kỹ thuật **rẻ** (vertex-sway, UV-scroll, sprite flipbook), **cap ~30fps**,
  ưu tiên animate vật trong khung nhìn. Cảnh nhẹ (low-poly/vertex-color) nên render liên tục 30fps vẫn mát.
- ✅ Đã làm: baked AO + vertex-sway lá thông (cap 30fps).
- ⏳ Tiếp theo: **blob shadow** (quad bóng mờ dưới cây/mỏ — định vị trên đất) → **billboard cây/đá**
  (sprite render từ góc cố định, facing-camera; công trình giữ 3D) → khói/nước/nhân vật.
- **Mỏ đá** (`components/scenery/StoneMine.tsx`): footprint 2×3 ô, nền sỏi (vertex-color,
  **cạnh/góc tan dần vào cỏ** qua viền bất quy tắc + vòng cỏ ngẫu nhiên để merge với cảnh)
  + tảng đá low-poly (icosahedron jitter) rải bằng InstancedMesh (1 draw call), màu đá
  biến thiên qua `instanceColor`. Cùng mẫu instancing như cây.
- **Mỏ quặng vàng** (`components/scenery/GoldMine.tsx`): stylized (Clash of Clans / Rise of
  Cultures / AoE) — đá **xám** góc cạnh bất đối xứng, phân tầng theo độ cao (KHÔNG tô vỉa
  vàng lên mặt đá). Vàng chỉ là **khối lăng trụ thót đầu nằm ngang** (`CylinderGeometry`
  rTop<rBot) gác trên đá + mảnh vàng vụn dưới chân. Nền sỏi loang cỏ. **Toàn bộ gộp thành
  1 BufferGeometry / 1 mesh / 1 draw call** (vertex-color, flatShading) — tối ưu mobile.
  Vùng loại trừ cây dùng chung `reserved()` trong `index.tsx`.
- **Material:** terrain + cây + đá + nền đất dùng `meshLambertMaterial` (rẻ hơn PBR
  `meshStandardMaterial`, vẫn nhận directional light để tạo khối). Giữ 1 directional light.

### Vì sao 40×40 hiện chạy ổn (chưa cần tối ưu thêm)
| | segments 8 + shadow | **hiện tại (seg 1, no shadow)** |
|---|---|---|
| Tam giác (1.600 tile) | ~1,5 triệu | **~58 K** |
| RAM geometry merge | ~165 MB | **~6 MB** |

→ Chunk/instancing/culling **chưa bắt buộc bây giờ**. Chúng là chuẩn bị cho khi
thêm công trình, animation, hoặc đẩy map/chi tiết lên cao hơn.

---

## 2. Ba nguồn nóng máy & cách dừng (kèm cái giá)

### Nguồn 1 — Render liên tục 60fps (`frameloop="always"`)
- r3f mặc định chạy `requestAnimationFrame` 60fps **không ngừng**; `useFrame` trong
  camera giữ vòng lặp sống. GPU vẽ lại toàn cảnh mỗi frame **kể cả khi đứng yên** →
  nóng + hao pin + throttle → lag.
- **Cách dừng:** `frameloop="demand"` + `invalidate()` khi pan/zoom.
- **Giá:** mọi animation nền (nước, cối xay, khói...) **đứng hình** trừ khi liên tục
  `invalidate()`. Phải gọi `invalidate()` thủ công ở mọi tương tác (dễ sót → "màn
  không cập nhật"). Township là "thành phố sống" → thực tế cần **adaptive frameloop**
  (demand khi idle, always khi có animation/tương tác), nên lợi ích co lại khi game đầy animation.

### Nguồn 2 — Số tam giác + shadow pass
- Mỗi tile nhiều segment + `castShadow` → toàn cảnh render **lần 2** cho shadow map.
- **Cách dừng:** giảm `segments` (đã làm: 8→1), tắt shadow (đã làm), hoặc dùng
  AO bake sẵn vào vertex color thay real-time shadow.
- **Giá:** mất gợn sóng viền tile (ở góc Township gần như không thấy) và mất bóng đổ
  thật (có thể bù bằng AO baked / contrast ánh sáng — rẻ hơn nhiều).

### Nguồn 3 — RAM merge + giật lúc load
- `mergeGeos` dựng 4.800 `BoxGeometry`, `toNonIndexed`, copy vào mảng lớn — **đồng bộ
  trên JS main thread** → đơ 1 nhịp lúc load; mảng non-indexed nằm thường trú RAM/VRAM.
- **Cách dừng:** `InstancedMesh` (1 geometry tile chung + danh sách ma trận) → RAM vài
  MB, không hitch, vẫn 1 draw call.
- **Giá:** mất biến đổi **hình dạng** per-tile (chỉ đổi được màu qua `instanceColor`,
  transform qua ma trận). Sỏi (pebbles) phải tách thành InstancedMesh riêng. Phải
  viết lại `GrassMap` từ kiểu merge sang instanced.

> Lưu ý: tắt segments+shadow (nguồn 2) đã gián tiếp giải quyết gần hết nguồn 3 ở quy
> mô 40×40. Instancing chỉ cần khi map/chi tiết lớn hơn nhiều hoặc cần biến thể động.

---

## 3. Kiến trúc đích (target architecture)

```
Scene
├─ Terrain: InstancedMesh theo CHUNK + theo loại tile (tĩnh)
├─ Decor lặp nhiều (cây, rào, đá...): InstancedMesh theo loại (tĩnh)
├─ Building tĩnh, lặp nhiều: InstancedMesh theo loại     ← chọn qua instanceId
├─ Building có state / animate: mesh riêng từng cái       ← dễ select & animate
└─ Frameloop: ADAPTIVE (demand khi idle, always khi có animation/tương tác)
```

### Cấu trúc thư mục đề xuất
```
src/
├─ game/
│  ├─ map-config.ts            # (đã có) kích thước, tileToWorld, isPlayable
│  ├─ frameloop/
│  │  └─ useAdaptiveFrameloop.ts   # gom logic demand/always một chỗ
│  └─ buildings/
│     ├─ building-registry.ts      # định nghĩa MỌI loại công trình (data)
│     ├─ building-types.ts         # type/interface dùng chung
│     └─ placed-buildings.ts       # store công trình đã đặt {type,x,z,rotation,level}
│
├─ components/
│  ├─ camera/                   # (đã có) CityCamera
│  ├─ terrain/
│  │  ├─ TerrainField.tsx       # điều phối: chia map thành chunk, render các chunk
│  │  ├─ TerrainChunk.tsx       # 1 vùng (vd 16×16 tile) → InstancedMesh, cull theo cụm
│  │  └─ tile-geometry.ts       # geometry tile dùng chung cho instancing
│  └─ buildings/
│     ├─ BuildingLayer.tsx      # đọc placed-buildings → render
│     ├─ InstancedBuildings.tsx # gom building lặp theo loại → 1 InstancedMesh/loại
│     ├─ Building.tsx           # 1 công trình riêng lẻ (state/animate/select)
│     └─ BuildingPlacementGhost.tsx  # preview lúc kéo-thả đặt nhà
│
└─ app/
   └─ index.tsx                 # ráp Canvas + TerrainField + BuildingLayer + camera
```

### Hợp đồng (contracts) chính
- **`TerrainChunk`**: props `(chunkX, chunkZ, size, tiles)`. Dựng **1 InstancedMesh**
  cho vùng, màu per-tile qua `instanceColor`. Chunk ngoài khung nhìn được three
  **frustum-cull cả cụm** (vì là 1 object có bounding box riêng).
- **`building-registry.ts`**: nguồn sự thật về loại công trình. Mỗi loại khai báo
  `{ model, footprint:[w,d], instanced:boolean, animated:boolean }`. Cờ `instanced`
  → vào InstancedBuildings hay Building riêng; cờ `animated` → adaptive frameloop biết
  khi nào bật `always`.
- **`placed-buildings.ts`**: store (Zustand/Context). Đặt/xóa/nâng cấp chỉ sửa store;
  `BuildingLayer` nhóm theo loại rồi đẩy vào instanced hoặc mesh riêng.
- **`useAdaptiveFrameloop`**: điều khiển `setFrameloop('demand'|'always')` theo trạng
  thái idle + có animation trong khung nhìn + đang tương tác hay không.

### Vì sao tách building khỏi terrain
- Building: ít hơn, nhiều loại, đặt/xóa động, có state, cần **chạm để chọn**, có thể animate.
- Terrain: hàng nghìn, gần như giống nhau, tĩnh → instancing hợp.
- Building là object riêng → **tự frustum-cull từng cái**; terrain gộp thành 1 instanced
  mesh khổng lồ thì **không cull được từng tile** → đó là lý do phải **chia chunk**.

### Chồng lấn vị trí (occupancy)
- Hiện CHƯA có hệ "ô đã chiếm" → object có thể đè nhau (vd cây mọc trên mỏ đá).
- Tạm thời: vùng loại trừ thủ công `inMine(x,z)` trong `index.tsx`, truyền `exclude` cho
  `PineForest` và filter `buildTreeClusters`. Khi làm `placed-buildings` (§3) nên thay bằng
  **occupancy grid** dùng chung: mọi scatter/đặt công trình kiểm tra ô trống trước.

### Bẫy đã biết
- `InstancedMesh` **không** cull từng instance; cull theo cả object → map lớn phải chunk.
- `frameloop="demand"` làm **animation đứng**; building animate cần adaptive frameloop.
- Chọn instance trong InstancedMesh phải dùng `instanceId` từ raycaster (cực hơn mesh thường).

---

## 4. Township — quy mô tham chiếu
- Township **không công bố grid chính thức** và **không phải lưới vuông cố định**;
  đất mở rộng theo **từng lô (land plot)** bất quy tắc khi lên cấp.
- Ước lượng tương đối (không chính thức): tối đa cỡ **~80–120 tile/chiều**, tổng vài
  nghìn ô nền — nhưng **không bao giờ render full chi tiết toàn map cùng lúc**.
- Họ dựa vào **culling theo vùng + LOD + instancing** → đúng kiến trúc mục 3.
- **Ý nghĩa:** 40×40 là nhỏ/thoải mái. Muốn nhắm cỡ Township thật thì đi to hơn nhiều,
  nhưng phải nhờ chunk + instancing + culling, KHÔNG phải "một mesh merge khổng lồ".

---

## 5. Lộ trình theo giai đoạn (làm khi nào, theo trigger)

> Nguyên tắc: **chỉ tối ưu khi có trigger thực sự**, tránh over-engineer sớm.

### Phase 0 — Hiện tại ✅
- 40×40, seg 1, no shadow, merge 1 draw call. Chạy ổn. **Không cần làm gì thêm.**

### Phase 1 — Khi bắt đầu thêm công trình
Trigger: cần đặt/hiển thị công trình trên map.
- [ ] `building-types.ts` + `building-registry.ts` (data, độc lập, không phá code cũ).
- [ ] `placed-buildings.ts` (store).
- [ ] `BuildingLayer` + `Building` (mesh riêng) cho vài loại đầu tiên.
- [ ] `useAdaptiveFrameloop` (nếu công trình có animation) — nếu chưa có animation thì
      hoãn, giữ `always`.

### Phase 2 — Khi có nhiều bản sao cùng loại / draw call tăng
Trigger: FPS tụt do nhiều object, hoặc cùng 1 loại nhà xuất hiện hàng chục+ lần.
- [ ] `InstancedBuildings` cho các loại `instanced: true`.
- [ ] Raycast theo `instanceId` để chọn instance.

### Phase 3 — Khi map/chi tiết lớn hơn hoặc load bị hitch
Trigger: map > ~60×60, hoặc bật lại segments/shadow, hoặc đơ lúc load, hoặc RAM cao.
- [ ] Tách terrain thành `TerrainChunk` (vd 16×16) + `TerrainField`.
- [ ] Chuyển terrain từ merge → `InstancedMesh` per chunk.
- [ ] Frustum-culling theo chunk (mặc định của three khi tách object).

### Phase 4 — Đánh bóng hiệu năng nâng cao (chỉ khi cần)
- [ ] LOD cho building ở xa.
- [ ] Texture atlas / gom material để giảm state change.
- [ ] AO baked thay real-time shadow để có chiều sâu mà vẫn mát.
- [ ] Adaptive frameloop tinh chỉnh (demand khi idle hoàn toàn).

---

## 6. Quy tắc khi tôi (AI) làm việc trên repo này
1. Đọc file này + `docs/camera-controls.md` trước khi đụng camera/terrain/hiệu năng.
2. Trước khi thêm tính năng tốn GPU → **hỏi user** (theo `CLAUDE.md`), nêu phương án nhẹ hơn.
3. **Chỉ tối ưu khi đúng trigger** ở mục 5 — không over-engineer sớm.
4. Verify trên Expo, không dùng web preview cho cảnh GL.
5. Khi đổi tham số camera (pitch/fov/zoom) → cập nhật `docs/camera-controls.md` cho khỏi lệch.
6. Cập nhật file này khi kiến trúc thay đổi (đánh dấu checkbox phase đã xong).
```
