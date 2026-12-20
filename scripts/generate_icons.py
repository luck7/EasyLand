#!/usr/bin/env python3
"""生成 PWA 图标 → public/icons/{icon-192,icon-512,maskable-512}.png

确定性绘制：天空渐变 + 白色建筑剪影（与 EasyLand 场景呼应）。
maskable 版本内容缩至安全区（中心 76%），四周留满背景。
用法：python3 scripts/generate_icons.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"

SKY_TOP = (56, 189, 248)    # #38bdf8
SKY_BOTTOM = (3, 105, 161)  # #0369a1
WHITE = (255, 255, 255)


def draw_icon(size: int, content_scale: float = 1.0) -> Image.Image:
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        t = y / max(size - 1, 1)
        r = round(SKY_TOP[0] + (SKY_BOTTOM[0] - SKY_TOP[0]) * t)
        g = round(SKY_TOP[1] + (SKY_BOTTOM[1] - SKY_TOP[1]) * t)
        b = round(SKY_TOP[2] + (SKY_BOTTOM[2] - SKY_TOP[2]) * t)
        for x in range(size):
            px[x, y] = (r, g, b)

    draw = ImageDraw.Draw(img)
    # 内容安全区（maskable 需要中心 80% 内）
    margin = size * (1 - content_scale) / 2
    box = size * content_scale

    ground_y = margin + box * 0.86
    radius = max(box * 0.03, 2)
    # 三栋建筑（左中右，高度错落）
    buildings = [
        (0.14, 0.42, 0.24, 0.86),
        (0.38, 0.22, 0.56, 0.86),
        (0.64, 0.52, 0.86, 0.86),
    ]
    for x0, y0, x1, y1 in buildings:
        draw.rounded_rectangle(
            [
                margin + box * x0,
                margin + box * y0,
                margin + box * x1,
                ground_y,
            ],
            radius=radius,
            fill=WHITE,
        )
    # 地面基线
    draw.rounded_rectangle(
        [margin + box * 0.08, ground_y + box * 0.02, margin + box * 0.92, ground_y + box * 0.08],
        radius=radius,
        fill=WHITE,
    )
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    draw_icon(192).save(OUT / "icon-192.png")
    draw_icon(512).save(OUT / "icon-512.png")
    draw_icon(512, content_scale=0.76).save(OUT / "maskable-512.png")
    for f in ("icon-192.png", "icon-512.png", "maskable-512.png"):
        p = OUT / f
        print(f"{p}: {p.stat().st_size} bytes")


if __name__ == "__main__":
    main()
