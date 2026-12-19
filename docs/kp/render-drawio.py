#!/usr/bin/env python3
"""Render simple .drawio (mxGraphModel) diagrams to SVG + PNG.

The draw.io CLI is not available on this machine, so this script draws the
subset of shapes used by the KP figures: rectangles, ellipses, rhombus,
actors, plain text and edges with waypoints. Times New Roman is used so the
figures match the report body font.
"""
from __future__ import annotations

import math
import subprocess
import sys
import textwrap
import xml.etree.ElementTree as ET
from pathlib import Path
from xml.sax.saxutils import escape

FONT = "Times New Roman, Liberation Serif, serif"

DEFAULTS = {
    "fillColor": "#ffffff",
    "strokeColor": "#333333",
    "fontColor": "#1a1a1a",
    "fontSize": "10",
    "strokeWidth": "1",
}


def parse_style(raw: str | None) -> dict[str, str]:
    style: dict[str, str] = {}
    if not raw:
        return style
    for part in raw.split(";"):
        part = part.strip()
        if not part:
            continue
        if "=" in part:
            key, value = part.split("=", 1)
            style[key.strip()] = value.strip()
        else:
            style[part] = "1"
    return style


def color(value: str | None, fallback: str) -> str:
    if not value or value == "none":
        return "none"
    return value


def numeric(value: str | None, fallback: float) -> float:
    try:
        return float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return fallback


class Node:
    def __init__(self, cell: ET.Element) -> None:
        geo = cell.find("mxGeometry")
        self.id = cell.get("id", "")
        self.parent = cell.get("parent", "")
        self.label = cell.get("value", "") or ""
        self.style = parse_style(cell.get("style"))
        self.x = numeric(geo.get("x") if geo is not None else None, 0)
        self.y = numeric(geo.get("y") if geo is not None else None, 0)
        self.w = numeric(geo.get("width") if geo is not None else None, 80)
        self.h = numeric(geo.get("height") if geo is not None else None, 40)

    @property
    def shape(self) -> str:
        if "shape" in self.style:
            return self.style["shape"]
        for token in ("ellipse", "rhombus", "actor", "text", "line"):
            if token in self.style:
                return "rect" if token == "text" else token
        return "rect"

    @property
    def cx(self) -> float:
        return self.x + self.w / 2

    @property
    def cy(self) -> float:
        return self.y + self.h / 2


class Edge:
    def __init__(self, cell: ET.Element) -> None:
        self.id = cell.get("id", "")
        self.label = cell.get("value", "") or ""
        self.style = parse_style(cell.get("style"))
        self.source = cell.get("source")
        self.target = cell.get("target")
        self.points: list[tuple[float, float]] = []
        geo = cell.find("mxGeometry")
        if geo is not None:
            array = geo.find("Array")
            if array is not None:
                for point in array.findall("mxPoint"):
                    self.points.append(
                        (
                            numeric(point.get("x"), 0),
                            numeric(point.get("y"), 0),
                        )
                    )


def load(path: Path) -> tuple[list[Node], list[Edge], float, float]:
    root = ET.parse(path).getroot()
    model = root.find("diagram/mxGraphModel")
    if model is None:
        model = root.find(".//mxGraphModel")
    if model is None:
        raise SystemExit(f"{path}: no mxGraphModel")
    nodes: list[Node] = []
    edges: list[Edge] = []
    for cell in model.iter("mxCell"):
        if cell.get("vertex") == "1":
            nodes.append(Node(cell))
        elif cell.get("edge") == "1":
            edges.append(Edge(cell))

    by_id = {node.id: node for node in nodes}

    def resolve(node: Node, seen: set[str]) -> None:
        if node.id in seen:
            return
        seen.add(node.id)
        parent = by_id.get(node.parent)
        if parent is not None:
            resolve(parent, seen)
            node.x += parent.x
            node.y += parent.y

    for node in nodes:
        resolve(node, set())

    max_x = max(
        [n.x + n.w for n in nodes]
        + [px for edge in edges for px, _ in edge.points]
        + [0]
    )
    max_y = max(
        [n.y + n.h for n in nodes]
        + [py for edge in edges for _, py in edge.points]
        + [0]
    )
    return nodes, edges, max_x + 40, max_y + 40


def clip(node: Node, toward_x: float, toward_y: float) -> tuple[float, float]:
    """Point on the node border in the direction of (toward_x, toward_y)."""
    dx = toward_x - node.cx
    dy = toward_y - node.cy
    if dx == 0 and dy == 0:
        return node.cx, node.cy
    half_w = node.w / 2
    half_h = node.h / 2
    scale_x = half_w / abs(dx) if dx else float("inf")
    scale_y = half_h / abs(dy) if dy else float("inf")
    scale = min(scale_x, scale_y)
    return node.cx + dx * scale, node.cy + dy * scale


def wrap(text: str, width: float, font_size: float) -> list[str]:
    lines: list[str] = []
    for raw_line in text.split("\n"):
        if not raw_line.strip():
            lines.append("")
            continue
        per_line = max(6, int((width - 12) / (font_size * 0.47)))
        lines.extend(textwrap.wrap(raw_line, per_line) or [""])
    return lines


def text_block(
    label: str,
    x: float,
    y: float,
    w: float,
    h: float,
    font_size: float,
    font_color: str,
    bold: bool = False,
    align: str = "center",
    v_align: str = "middle",
    pad: float = 8.0,
) -> str:
    lines = [line.replace(" ", "\u00a0") for line in wrap(label, w, font_size)]
    line_height = font_size * 1.22
    total = line_height * len(lines)
    if v_align == "top":
        start = y + font_size * 0.95 + 4
    else:
        start = y + (h - total) / 2 + font_size * 0.92
    anchor = {"center": "middle", "left": "start", "right": "end"}[align]
    if align == "left":
        anchor_x = x + pad
    elif align == "right":
        anchor_x = x + w - pad
    else:
        anchor_x = x + w / 2
    weight = ' font-weight="bold"' if bold else ""
    out = [
        f'<text x="{anchor_x:.1f}" y="{start:.1f}" font-family="{FONT}" '
        f'font-size="{font_size}" fill="{font_color}" text-anchor="{anchor}"'
        f'{weight}>'
    ]
    for index, line in enumerate(lines):
        dy = 0 if index == 0 else line_height
        out.append(f'<tspan x="{anchor_x:.1f}" dy="{dy:.1f}">{escape(line)}</tspan>')
    out.append("</text>")
    return "".join(out)


def draw_node(node: Node) -> str:
    style = node.style
    fill = color(style.get("fillColor"), DEFAULTS["fillColor"])
    stroke = color(style.get("strokeColor"), DEFAULTS["strokeColor"])
    font_color = style.get("fontColor", DEFAULTS["fontColor"])
    font_size = numeric(style.get("fontSize"), 10)
    stroke_width = numeric(style.get("strokeWidth"), 1)
    bold = style.get("fontStyle") == "1"
    dash = ' stroke-dasharray="4 4"' if style.get("dashed") == "1" else ""
    base = (
        f'fill="{fill}" stroke="{stroke}" stroke-width="{stroke_width}"{dash}'
    )
    align = "left" if style.get("align") == "left" else "center"
    v_align = "top" if style.get("verticalAlign") == "top" else "middle"
    parts: list[str] = []

    if node.shape == "table":
        header_h = numeric(style.get("startSize"), 30)
        border = stroke
        body_top = node.y + header_h
        parts.append(
            f'<rect x="{node.x:.1f}" y="{node.y:.1f}" width="{node.w:.1f}" '
            f'height="{node.h:.1f}" rx="0" fill="#ffffff" stroke="{border}" '
            f'stroke-width="{stroke_width}"/>'
        )
        parts.append(
            f'<rect x="{node.x:.1f}" y="{node.y:.1f}" width="{node.w:.1f}" '
            f'height="{header_h:.1f}" rx="0" {base}/>'
        )
        parts.append(
            text_block(
                node.label,
                node.x,
                node.y,
                node.w,
                header_h,
                font_size,
                font_color,
                True,
                "center",
                "middle",
            )
        )
        return "".join(parts)
    elif node.shape == "tableRow":
        font_style = numeric(style.get("fontStyle"), 0)
        row_bold = bool(int(font_style) & 1)
        row_fresh = numeric(style.get("fontSize"), font_size)
        row_color = style.get("fontColor", font_color)
        parts.append(
            f'<line x1="{node.x:.1f}" y1="{node.y + node.h:.1f}" '
            f'x2="{node.x + node.w:.1f}" y2="{node.y + node.h:.1f}" '
            f'stroke="#D8CCE8" stroke-width="0.75"/>'
        )
        row_label, _, type_label = node.label.partition(" : ")
        parts.append(
            text_block(
                row_label,
                node.x,
                node.y,
                node.w,
                node.h,
                row_fresh,
                row_color,
                row_bold,
                "left",
                "middle",
            )
        )
        if type_label:
            parts.append(
                text_block(
                    type_label,
                    node.x,
                    node.y,
                    node.w,
                    node.h,
                    max(8.0, row_fresh - 3),
                    "#6B5B7E",
                    False,
                    "right",
                    "middle",
                    pad=6.0,
                )
            )
        return "".join(parts)
    elif node.shape == "ellipse":
        parts.append(
            f'<ellipse cx="{node.cx:.1f}" cy="{node.cy:.1f}" '
            f'rx="{node.w / 2:.1f}" ry="{node.h / 2:.1f}" {base}/>'
        )
    elif node.shape == "rhombus":
        points = (
            f"{node.cx:.1f},{node.y:.1f} {node.x + node.w:.1f},{node.cy:.1f} "
            f"{node.cx:.1f},{node.y + node.h:.1f} {node.x:.1f},{node.cy:.1f}"
        )
        parts.append(f'<polygon points="{points}" {base}/>')
    elif node.shape == "actor":
        top = node.y + 4
        head_r = node.w * 0.22
        parts.append(
            f'<circle cx="{node.cx:.1f}" cy="{top + head_r:.1f}" r="{head_r:.1f}" '
            f'{base}/>'
        )
        body_top = top + head_r * 2
        body_bottom = node.y + node.h * 0.62
        parts.append(
            f'<line x1="{node.cx:.1f}" y1="{body_top:.1f}" x2="{node.cx:.1f}" '
            f'y2="{body_bottom:.1f}" stroke="{stroke}" stroke-width="{stroke_width}"/>'
        )
        arms_y = body_top + (body_bottom - body_top) * 0.3
        parts.append(
            f'<line x1="{node.x + 2:.1f}" y1="{arms_y:.1f}" '
            f'x2="{node.x + node.w - 2:.1f}" y2="{arms_y:.1f}" '
            f'stroke="{stroke}" stroke-width="{stroke_width}"/>'
        )
        parts.append(
            f'<line x1="{node.cx:.1f}" y1="{body_bottom:.1f}" '
            f'x2="{node.x + 2:.1f}" y2="{node.y + node.h:.1f}" '
            f'stroke="{stroke}" stroke-width="{stroke_width}"/>'
        )
        parts.append(
            f'<line x1="{node.cx:.1f}" y1="{body_bottom:.1f}" '
            f'x2="{node.x + node.w - 2:.1f}" y2="{node.y + node.h:.1f}" '
            f'stroke="{stroke}" stroke-width="{stroke_width}"/>'
        )
        if style.get("verticalLabelPosition") == "top":
            label_y = node.y - 26
        else:
            label_y = node.y + node.h
        parts.append(
            text_block(
                node.label,
                node.x - 36,
                label_y,
                node.w + 72,
                22,
                font_size,
                font_color,
                bold,
            )
        )
        return "".join(parts)
    elif node.shape == "line":
        parts.append(
            f'<line x1="{node.x:.1f}" y1="{node.cy:.1f}" x2="{node.x + node.w:.1f}" '
            f'y2="{node.cy:.1f}" stroke="{stroke}" stroke-width="{stroke_width}"{dash}/>'
        )
        return "".join(parts)
    else:
        radius = (
            min(12.0, node.h * 0.18, node.w * 0.18)
            if style.get("rounded") == "1"
            else 0
        )
        parts.append(
            f'<rect x="{node.x:.1f}" y="{node.y:.1f}" width="{node.w:.1f}" '
            f'height="{node.h:.1f}" rx="{radius:.1f}" {base}/>'
        )

    if fill == "none" and stroke == "none":
        parts = []
    parts.append(
        text_block(
            node.label,
            node.x,
            node.y,
            node.w,
            node.h,
            font_size,
            font_color,
            bold,
            align,
            v_align,
        )
    )
    return "".join(parts)


def arrow_head(x1: float, y1: float, x2: float, y2: float, stroke: str) -> str:
    size = 8
    angle = math.atan2(y2 - y1, x2 - x1)
    left = (
        x2 - size * math.cos(angle - 0.42),
        y2 - size * math.sin(angle - 0.42),
    )
    right = (
        x2 - size * math.cos(angle + 0.42),
        y2 - size * math.sin(angle + 0.42),
    )
    points = f"{x2:.1f},{y2:.1f} {left[0]:.1f},{left[1]:.1f} {right[0]:.1f},{right[1]:.1f}"
    return f'<polygon points="{points}" fill="{stroke}" stroke="{stroke}"/>'


def er_marker(
    kind: str, x1: float, y1: float, x2: float, y2: float, stroke: str
) -> str:
    """Draw simple crow's-foot/ER cardinality markers from (x1,y1) to (x2,y2)."""
    if not kind.startswith("ER"):
        return ""
    dx = x2 - x1
    dy = y2 - y1
    length = math.hypot(dx, dy)
    if length == 0:
        return ""
    ux, uy = dx / length, dy / length
    px, py = -uy, ux
    parts: list[str] = []

    def tick(distance: float) -> str:
        cx = x2 - ux * distance
        cy = y2 - uy * distance
        half = 6
        return (
            f'<line x1="{cx - px * half:.1f}" y1="{cy - py * half:.1f}" '
            f'x2="{cx + px * half:.1f}" y2="{cy + py * half:.1f}" '
            f'stroke="{stroke}" stroke-width="1.2"/>'
        )

    def circle(distance: float) -> str:
        cx = x2 - ux * distance
        cy = y2 - uy * distance
        return (
            f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="4.5" '
            f'fill="#ffffff" stroke="{stroke}" stroke-width="1.2"/>'
        )

    def crow(distance: float) -> str:
        base_x = x2 - ux * distance
        base_y = y2 - uy * distance
        spread = 7
        lines = []
        for offset in (-spread, 0, spread):
            lines.append(
                f'<line x1="{base_x:.1f}" y1="{base_y:.1f}" '
                f'x2="{x2 + px * offset:.1f}" y2="{y2 + py * offset:.1f}" '
                f'stroke="{stroke}" stroke-width="1.2"/>'
            )
        return "".join(lines)

    if kind in ("ERone",):
        parts.append(tick(9))
    elif kind in ("ERmandOne", "ERzeroToOne"):
        parts.append(tick(13))
        parts.append(tick(8))
    elif kind in ("ERmany",):
        parts.append(crow(12))
    elif kind == "ERoneToMany":
        parts.append(crow(12))
        parts.append(tick(20))
    elif kind == "ERzeroToMany":
        parts.append(circle(20))
        parts.append(crow(12))
    else:
        parts.append(tick(9))
    return "".join(parts)


def anchor_point(
    node: Node, style: dict[str, str], prefix: str
) -> tuple[float, float] | None:
    """Fixed connection point from draw.io entryX/entryY or exitX/exitY."""
    x_frac = style.get(f"{prefix}X")
    y_frac = style.get(f"{prefix}Y")
    if x_frac is None or y_frac is None:
        return None
    return (
        node.x + node.w * numeric(x_frac, 0.5),
        node.y + node.h * numeric(y_frac, 0.5),
    )


def polyline_midpoint(path: list[tuple[float, float]]) -> tuple[float, float]:
    """Point halfway along the polyline, measured by arc length."""
    if len(path) < 2:
        return path[0]
    lengths = [
        math.dist(path[index], path[index + 1])
        for index in range(len(path) - 1)
    ]
    target = sum(lengths) / 2
    for index, length in enumerate(lengths):
        if target <= length or index == len(lengths) - 1:
            ratio = target / length if length else 0
            x0, y0 = path[index]
            x1, y1 = path[index + 1]
            return x0 + (x1 - x0) * ratio, y0 + (y1 - y0) * ratio
        target -= length
    return path[-1]


def draw_edge(edge: Edge, nodes: dict[str, Node]) -> str:
    source = nodes.get(edge.source or "")
    target = nodes.get(edge.target or "")
    if source is None or target is None:
        return ""

    start = anchor_point(source, edge.style, "exit")
    end = anchor_point(target, edge.style, "entry")
    if edge.points:
        if start is None:
            start = clip(source, *edge.points[0])
        if end is None:
            end = clip(target, *edge.points[-1])
        path = [start, *edge.points, end]
    else:
        if start is None:
            start = clip(source, target.cx, target.cy)
        if end is None:
            end = clip(target, source.cx, source.cy)
        path = [start, end]

    stroke = edge.style.get("strokeColor", "#4A3A5A")
    width = numeric(edge.style.get("strokeWidth"), 1)
    dash = (
        ' stroke-dasharray="5 4"' if edge.style.get("dashed") == "1" else ""
    )
    points = " ".join(f"{x:.1f},{y:.1f}" for x, y in path)
    parts = [
        f'<polyline points="{points}" fill="none" stroke="{stroke}" '
        f'stroke-width="{width}"{dash}/>'
    ]
    start_arrow = edge.style.get("startArrow", "none")
    end_arrow = edge.style.get("endArrow", "classic")
    if start_arrow != "none":
        if start_arrow.startswith("ER"):
            parts.append(er_marker(start_arrow, *path[1], *path[0], stroke))
        else:
            parts.append(arrow_head(*path[1], *path[0], stroke))
    if end_arrow != "none":
        if end_arrow.startswith("ER"):
            parts.append(er_marker(end_arrow, *path[-2], *path[-1], stroke))
        else:
            parts.append(arrow_head(*path[-2], *path[-1], stroke))

    if edge.label:
        mid_x, mid_y = polyline_midpoint(path)
        font_size = numeric(edge.style.get("fontSize"), 9)
        lines = edge.label.split("\n")
        longest = max(len(line) for line in lines)
        label_w = max(28, longest * font_size * 0.58 + 8)
        label_h = max(font_size * 1.6, len(lines) * font_size * 1.22 + 6)
        parts.append(
            f'<rect x="{mid_x - label_w / 2:.1f}" y="{mid_y - label_h / 2:.1f}" '
            f'width="{label_w:.1f}" height="{label_h:.1f}" fill="#ffffff"/>'
        )
        parts.append(
            text_block(
                edge.label,
                mid_x - label_w / 2,
                mid_y - label_h / 2,
                label_w,
                label_h,
                font_size,
                edge.style.get("fontColor", "#3B2A4A"),
            )
        )
    return "".join(parts)


def render(source: Path, out_dir: Path, width_px: int = 4000) -> tuple[Path, Path]:
    nodes, edges, width, height = load(source)
    by_id = {node.id: node for node in nodes}
    body = [draw_node(node) for node in nodes]
    body.extend(draw_edge(edge, by_id) for edge in edges)
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width:.0f}" '
        f'height="{height:.0f}" viewBox="0 0 {width:.0f} {height:.0f}">'
        f'<rect width="100%" height="100%" fill="#ffffff"/>'
        + "".join(body)
        + "</svg>"
    )
    out_dir.mkdir(parents=True, exist_ok=True)
    svg_path = out_dir / (source.stem + ".svg")
    png_path = out_dir / (source.stem + ".png")
    svg_path.write_text(svg, encoding="utf-8")
    scale = width_px / width
    subprocess.run(
        [
            "rsvg-convert",
            "-w",
            str(int(width * scale)),
            "-b",
            "white",
            "-o",
            str(png_path),
            str(svg_path),
        ],
        check=True,
    )
    return svg_path, png_path


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print("usage: render-drawio.py <file.drawio|dir> [out_dir]")
        return 1
    target = Path(argv[1])
    sources = sorted(target.glob("*.drawio")) if target.is_dir() else [target]
    out_dir = Path(argv[2]) if len(argv) > 2 else Path("docs/kp/figures")
    for source in sources:
        svg_path, png_path = render(source, out_dir)
        print(f"{source.name} -> {svg_path.name}, {png_path.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
