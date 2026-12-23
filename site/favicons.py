#!/usr/bin/env python3
"""Renders static/favicon.png and static/favicon.ico from the logo,
static/favicon.svg, with the resvg pinned below. Rerun it whenever the logo
changes: python3 site/favicons.py

favicon.ico holds one 32 px frame, stored as PNG, as
https://evilmartians.com/chronicles/how-to-favicon-in-2021-six-files-that-fit-most-needs
recommends. favicon.png is 192 px, for whatever wants a bigger bitmap.
layouts/_partials/docs/html-head-favicon.html links all three files.

Like build.sh with Hugo, it uses the resvg on PATH only if that is the pinned
version, and otherwise fetches it: a pinned renderer renders the same bytes,
so a rerun on an unchanged logo changes nothing. To bump resvg, change VERSION
and copy the linux-x86_64 tarball's sha256 from the release's assets on GitHub.
"""
import hashlib
import io
import shutil
import struct
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

VERSION = "0.51.0"
SHA256 = "e2a3e1fd663fe4d1bb9569b8080dd86115194a47cdf3462c98bdcb2f1c453bb8"
URL = f"https://github.com/linebender/resvg/releases/download/v{VERSION}/resvg-linux-x86_64.tar.gz"

STATIC = Path(__file__).resolve().parent / "static"
LOGO = STATIC / "favicon.svg"
ICO_SIZES = (32,)
PNG_SIZE = 192


def pinned_resvg(tmp):
    found = shutil.which("resvg")
    if found:
        version = subprocess.run([found, "--version"], capture_output=True, text=True).stdout.strip()
        if version == VERSION:
            return found
    print(f"Fetching resvg {VERSION} (found: {found or 'none'})")
    tarball = urllib.request.urlopen(URL).read()
    digest = hashlib.sha256(tarball).hexdigest()
    if digest != SHA256:
        sys.exit(f"resvg tarball has sha256 {digest}, not the pinned {SHA256}")
    with tarfile.open(fileobj=io.BytesIO(tarball)) as tar:
        tar.extract("resvg", tmp, filter="data")
    return str(Path(tmp) / "resvg")


def render(resvg, size):
    """The logo as a size x size PNG."""
    return subprocess.run(
        [resvg, "--width", str(size), "--height", str(size), str(LOGO), "-c"],
        capture_output=True, check=True,
    ).stdout


def ico(frames):
    """An ICO file holding the given {size: PNG bytes} frames."""
    header = struct.pack("<HHH", 0, 1, len(frames))  # reserved, type 1 = icon, count
    offset = len(header) + 16 * len(frames)
    entries = images = b""
    for size, png in frames.items():
        # width, height, palette size, reserved, colour planes, bits per pixel,
        # image length, image offset
        entries += struct.pack("<BBBBHHII", size, size, 0, 0, 1, 32, len(png), offset)
        images += png
        offset += len(png)
    return header + entries + images


def main():
    with tempfile.TemporaryDirectory() as tmp:
        resvg = pinned_resvg(tmp)
        (STATIC / "favicon.ico").write_bytes(ico({size: render(resvg, size) for size in ICO_SIZES}))
        (STATIC / "favicon.png").write_bytes(render(resvg, PNG_SIZE))
    print(f"Wrote {STATIC / 'favicon.ico'} and {STATIC / 'favicon.png'}")


if __name__ == "__main__":
    main()
