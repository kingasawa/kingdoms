@AGENTS.md

# UI Design Rules

## GPU / Performance
Trước khi implement bất kỳ tính năng UI nào có khả năng gây nóng máy hoặc tốn pin do tải nặng GPU, **bắt buộc phải hỏi lại user trước**. Các trường hợp cần hỏi bao gồm (nhưng không giới hạn):
- Animation liên tục chạy vòng lặp (particle system, shader, continuous canvas redraw)
- Render 3D / WebGL / Three.js trong game loop
- Heavy blur, shadow, hay filter effects trên nhiều element cùng lúc
- Real-time map rendering với số lượng tile lớn
- Background video hoặc live canvas animation

Khi hỏi, nêu rõ: tính năng cụ thể, lý do tại sao tốn GPU, và đề xuất giải pháp thay thế nhẹ hơn nếu có.
