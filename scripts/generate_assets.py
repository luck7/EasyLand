#!/usr/bin/env python3
"""生成半真实 API 数据集 → public/api/district.json

确定性（固定种子），可重复执行。数据遵循 EasyLand API 契约：
{ district: {...}, features: [ {kind, properties, geometry:{type:"Polygon", coordinates:[[[x,z],...]]}} ] }
坐标为局部米制（原点 = 区域中心）。elevationM 留 0，由前端 normalize 按高度场重算。

用法：python3 scripts/generate_assets.py
"""

import json
import math
import random
from pathlib import Path

SEED = 20261218
OUT = Path(__file__).resolve().parent.parent / "public" / "api" / "district.json"

COLS, ROWS = 6, 5
CELL_W, CELL_H = 58, 48

# 6×5 用地布局（覆盖全部 landUse）
LAYOUT = [
    ["residential", "residential", "school", "residential", "commercial", "residential"],
    ["residential", "park", "residential", "residential", "commercial", "other"],
    ["transport", "residential", "residential", "park", "residential", "residential"],
    ["hospital", "residential", "residential", "residential", "commercial", "residential"],
    ["residential", "other", "residential", "residential", "park", "residential"],
]

BUILDINGS_PER = {
    "residential": 12, "commercial": 9, "park": 0, "school": 4,
    "hospital": 3, "transport": 6, "other": 7,
}
FLOORS = {
    "residential": (2, 9), "commercial": (4, 18), "park": (1, 1), "school": (2, 3),
    "hospital": (4, 8), "transport": (1, 2), "other": (2, 5),
}
SCORE = {
    "residential": (60, 90), "commercial": (52, 80), "park": (74, 95), "school": (70, 92),
    "hospital": (62, 88), "transport": (50, 76), "other": (48, 74),
}
FACILITY_NAMES = {
    "school": ["松林湾小学"],
    "hospital": ["松林湾社区医院"],
    "park": ["松林公园", "鹭栖公园", "望江公园"],
    "transport": ["松林湾地铁站"],
}


def shoelace(ring):
    s = 0.0
    for i in range(len(ring) - 1):
        x1, z1 = ring[i]
        x2, z2 = ring[i + 1]
        s += x1 * z2 - x2 * z1
    return abs(s) / 2


def main():
    rng = random.Random(SEED)
    width, height = COLS * CELL_W, ROWS * CELL_H

    # 共享网格节点 + 抖动（相邻地块共边）
    nodes = []
    for j in range(ROWS + 1):
        row = []
        for i in range(COLS + 1):
            jx = 0 if i in (0, COLS) else rng.uniform(-6, 6)
            jz = 0 if j in (0, ROWS) else rng.uniform(-6, 6)
            row.append((-width / 2 + i * CELL_W + jx, -height / 2 + j * CELL_H + jz))
        nodes.append(row)

    features = []
    facility_seq = {}
    seq = 0
    for j in range(ROWS):
        for i in range(COLS):
            use = LAYOUT[j][i]
            ring = [nodes[j][i], nodes[j][i + 1], nodes[j + 1][i + 1], nodes[j + 1][i], nodes[j][i]]
            pid = f"parcel-{seq}"
            if use in FACILITY_NAMES:
                facility_seq.setdefault(use, 0)
                name = FACILITY_NAMES[use][facility_seq[use]]
                facility_seq[use] += 1
            else:
                name = f"松林湾 {seq + 1} 号"
            lo, hi = SCORE[use]
            features.append({
                "kind": "parcel",
                "properties": {
                    "id": pid,
                    "name": name,
                    "landUse": use,
                    "areaSqm": round(shoelace(ring)),
                    "livabilityScore": rng.randint(lo, hi),
                },
                "geometry": {"type": "Polygon", "coordinates": [[[round(x, 2), round(z, 2)] for x, z in ring]]},
            })
            seq += 1

    # 建筑：每地块网格槽位（确定性、不重叠）
    bseq = 0
    half_w, half_d = CELL_W / 2 - 8, CELL_H / 2 - 8
    for j in range(ROWS):
        for i in range(COLS):
            use = LAYOUT[j][i]
            count = BUILDINGS_PER[use]
            if count == 0:
                continue
            pcx = sum(n[0] for n in (nodes[j][i], nodes[j][i + 1], nodes[j + 1][i + 1], nodes[j + 1][i])) / 4
            pcz = sum(n[1] for n in (nodes[j][i], nodes[j][i + 1], nodes[j + 1][i + 1], nodes[j + 1][i])) / 4
            cols = max(1, math.ceil(math.sqrt(count * (half_w * 2) / (half_d * 2))))
            rows = math.ceil(count / cols)
            slot_w, slot_d = (half_w * 2) / cols, (half_d * 2) / rows
            lo, hi = FLOORS[use]
            for k in range(count):
                cx = pcx - half_w + slot_w * (k % cols + 0.5) + rng.uniform(-1, 1)
                cz = pcz - half_d + slot_d * (k // cols + 0.5) + rng.uniform(-1, 1)
                w = rng.uniform(6, max(6.5, min(13, slot_w - 4)))
                d = rng.uniform(6, max(6.5, min(11, slot_d - 4)))
                floors = rng.randint(lo, hi)
                ring = [
                    [round(cx - w / 2, 2), round(cz - d / 2, 2)],
                    [round(cx + w / 2, 2), round(cz - d / 2, 2)],
                    [round(cx + w / 2, 2), round(cz + d / 2, 2)],
                    [round(cx - w / 2, 2), round(cz + d / 2, 2)],
                    [round(cx - w / 2, 2), round(cz - d / 2, 2)],
                ]
                features.append({
                    "kind": "building",
                    "properties": {
                        "id": f"bld-{bseq}",
                        "parcelId": f"parcel-{j * COLS + i}",
                        "floors": floors,
                        "heightM": round(floors * 3.2, 1),
                    },
                    "geometry": {"type": "Polygon", "coordinates": [ring]},
                })
                bseq += 1

    payload = {
        "district": {
            "id": "district-api",
            "name": "松林湾",
            "center": [0, 0],
            "radiusM": round(math.hypot(width / 2, height / 2)),
        },
        "features": features,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    parcels = sum(1 for f in features if f["kind"] == "parcel")
    print(f"wrote {OUT}: {parcels} parcels, {bseq} buildings, {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
