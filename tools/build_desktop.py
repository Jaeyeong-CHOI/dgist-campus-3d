#!/usr/bin/env python3
"""Build a single offline campus viewer using Python 3.8+ and a full checkout."""

import argparse
import base64
import gzip
import html
import json
import posixpath
import re
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DESKTOP = ROOT / "tools/desktop"
THREE = ROOT / "viewer/lib/three"
ADDONS = THREE / "examples/jsm"
BASIS = ADDONS / "libs/basis"


def read(path):
    return path.read_text(encoding="utf-8")


def encoded(data):
    return base64.b64encode(data).decode("ascii")


def inline_json(data, compact=False):
    # Even inside a script, a literal HTML end tag closes the element.
    separators = (",", ":") if compact else None
    return json.dumps(data, ensure_ascii=False, separators=separators).replace("<", r"\u003c")


def module_map():
    # A data: module cannot resolve relative imports. Give each vendored
    # dependency its own import-map key, including the dynamic HDR loader.
    modules = {
        "three/core": read(THREE / "build/three.core.min.js"),
        "three": read(THREE / "build/three.module.min.js").replace(
            "./three.core.min.js", "three/core"
        ),
    }
    for path in sorted(ADDONS.rglob("*.js")):
        if path.parent == BASIS:  # loaded as a script by the KTX2 worker
            continue
        key = "three/addons/" + path.relative_to(ADDONS).as_posix()

        def resolve(match):
            name = posixpath.normpath(posixpath.join(posixpath.dirname(key), match[2]))
            return match[1] + name

        modules[key] = re.sub(r"""(\bfrom\s*['"])(\.{1,2}/[^'"]+\.js)(?=['"])""",
                              resolve, read(path))
    modules["campus-desktop"] = read(DESKTOP / "app.mjs")
    return {"imports": {k: "data:text/javascript;base64," + encoded(v.encode("utf-8"))
                        for k, v in modules.items()}}


def asset_names(index):
    for module in index["modules"]:
        yield module["lod0"]
        if module.get("lod1"):
            yield module["lod1"]
    terrain = index["layers"]["terrain"]
    yield terrain["glb"]
    if terrain.get("backdrop"):
        yield terrain["backdrop"]
    yield terrain["height_grid"]["file"]
    for layer, entries in index["layers"].items():
        if layer != "terrain":
            for entry in entries:
                yield entry["glb"]
    yield "viewer/env/sky-1k.hdr"
    for name in ("basis_transcoder.js", "basis_transcoder.wasm"):
        yield (BASIS / name).relative_to(ROOT).as_posix()


def credits():
    return html.escape("\n\n".join([
        read(ROOT / "LICENSE.md"), read(ROOT / "SOURCES.md"),
        "Three.js\n" + read(THREE / "LICENSE"),
        "Basis Universal\n" + read(BASIS / "README.md"),
        "\n" + read(DESKTOP / "Apache-2.0.txt"),
    ]))


def build(output):
    index = json.loads(read(ROOT / "index.json"))
    manifest = {}
    for name in dict.fromkeys(asset_names(index)):
        path = (ROOT / name).resolve()
        path.relative_to(ROOT)  # only embed files inside this checkout
        manifest[name] = [f"asset-{len(manifest)}", path.stat().st_size]

    style = read(DESKTOP / "style.css").replace(
        "{{hero}}", encoded((ROOT / "docs/images/hero.jpg").read_bytes())
    )
    fields = {
        "style": style, "version": html.escape(index["version"]),
        "build": html.escape(index["build"]), "credits": credits(),
        "importmap": inline_json(module_map()), "index": inline_json(index, compact=True),
        "manifest": inline_json(manifest), "loader": read(DESKTOP / "bootstrap.js"),
    }
    before, after = read(DESKTOP / "index.html").split("{{assets}}")
    before = re.sub(r"{{(\w+)}}", lambda m: fields[m[1]], before)

    # Keep peak memory bounded by one asset, and publish only complete builds.
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        dest = Path(temp) / "viewer.html"
        with dest.open("w", encoding="utf-8", newline="\n") as out:
            out.write(before)
            for name, (tag, size) in manifest.items():
                data = (ROOT / name).read_bytes()
                if len(data) != size:
                    raise ValueError(f"File changed while packing: {name}")
                out.write(f'<script type="application/octet-stream" id="{tag}">')
                out.write(encoded(gzip.compress(data, compresslevel=6, mtime=0)))
                out.write("</script>\n")
            out.write(after)
        dest.replace(output)
    print(f"{output} ({len(manifest)} assets, {output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist/DGIST-Campus-3D.html",
                        help="HTML file to create (default: dist/DGIST-Campus-3D.html)")
    build(parser.parse_args().output)
