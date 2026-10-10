"""Dessin SVG d'un graphe de calcul (infrastructure fournie).

Lit uniquement les attributs .data, .grad, ._prev et ._op de tes objets.
Convention Saccade : valeurs en sarcelle (forward), gradients en vermillon (backward).
"""

from __future__ import annotations

from html import escape

SIGNAL, GRAD, INK, RULE, SURFACE = "#1F6F78", "#B4492F", "#1E1D1B", "#BDB3A2", "#FFFDF8"


def _collect(root):
    nodes, edges, stack, seen = [], [], [root], set()
    while stack:
        v = stack.pop()
        if id(v) in seen:
            continue
        seen.add(id(v))
        nodes.append(v)
        for child in getattr(v, "_prev", ()):
            edges.append((child, v))
            stack.append(child)
    return nodes, edges


def draw_graph(root, labels: dict | None = None):
    """Affiche le graphe dont `root` est la sortie. `labels` : {id(objet): "nom"} optionnel."""
    labels = labels or {}
    nodes, edges = _collect(root)
    # profondeur = distance maximale à la racine (mise en couches de droite à gauche)
    depth = {id(root): 0}
    changed = True
    while changed:
        changed = False
        for child, parent in edges:
            d = depth.get(id(parent), 0) + 1
            if depth.get(id(child), -1) < d:
                depth[id(child)] = d
                changed = True
    max_d = max(depth.values()) if depth else 0
    layers: dict[int, list] = {}
    for v in nodes:
        layers.setdefault(depth[id(v)], []).append(v)
    W, Hn, gx, gy = 150, 46, 60, 22
    pos = {}
    for d, vs in layers.items():
        for i, v in enumerate(vs):
            x = (max_d - d) * (W + gx) + 10
            y = i * (Hn + gy) + 10
            pos[id(v)] = (x, y)
    width = (max_d + 1) * (W + gx) + 20
    height = max(len(vs) for vs in layers.values()) * (Hn + gy) + 20
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
             f'font-family="JetBrains Mono, monospace" font-size="11">',
             f'<defs><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto">'
             f'<path d="M0,0L10,5L0,10z" fill="{RULE}"/></marker></defs>']
    for child, parent in edges:
        x1, y1 = pos[id(child)]
        x2, y2 = pos[id(parent)]
        parts.append(f'<line x1="{x1 + W}" y1="{y1 + Hn / 2}" x2="{x2}" y2="{y2 + Hn / 2}" '
                     f'stroke="{RULE}" stroke-width="1.5" marker-end="url(#a)"/>')
    for v in nodes:
        x, y = pos[id(v)]
        op = escape(str(getattr(v, "_op", "") or ""))
        name = escape(labels.get(id(v), ""))
        head = (name + " " if name else "") + (f"[{op}]" if op else "")
        parts.append(f'<rect x="{x}" y="{y}" width="{W}" height="{Hn}" rx="6" fill="{SURFACE}" stroke="{INK}" stroke-width="1"/>')
        parts.append(f'<text x="{x + 8}" y="{y + 14}" fill="{INK}">{head or "·"}</text>')
        parts.append(f'<text x="{x + 8}" y="{y + 28}" fill="{SIGNAL}">data {v.data:.4g}</text>')
        parts.append(f'<text x="{x + 8}" y="{y + 41}" fill="{GRAD}">grad {getattr(v, "grad", 0.0):.4g}</text>')
    parts.append("</svg>")
    svg = "".join(parts)
    try:
        from IPython.display import SVG, display

        display(SVG(svg))
    except ImportError:
        return svg
    return None
