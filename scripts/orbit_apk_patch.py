"""Create an Orbit APK delta using unchanged ZIP payloads from a signed base."""

import argparse
import hashlib
import json
import struct
from pathlib import Path
from zipfile import ZipFile


def payloads(apk):
    with ZipFile(apk) as archive, apk.open("rb") as raw:
        for info in sorted(archive.infolist(), key=lambda item: item.header_offset):
            raw.seek(info.header_offset + 26)
            name, extra = struct.unpack("<HH", raw.read(4))
            start = info.header_offset + 30 + name + extra
            if info.compress_size:
                yield info.filename, start, info.compress_size


def make_patch(base, target):
    old, new = base.read_bytes(), target.read_bytes()
    previous = {name: (start, size) for name, start, size in payloads(base)}
    patch = bytearray(struct.pack(">4sQ", b"ODP1", len(new)))
    cursor = 0

    def literal(end):
        if end > cursor:
            patch.extend(struct.pack(">BI", 0, end - cursor))
            patch.extend(new[cursor:end])

    for name, offset, size in payloads(target):
        prior = previous.get(name)
        if prior is None or prior[1] != size or size < 32:
            continue
        start, _ = prior
        if old[start:start + size] != new[offset:offset + size]:
            continue
        literal(offset)
        patch.extend(struct.pack(">BIQ", 1, size, start))
        cursor = offset + size
    literal(len(new))
    return old, new, patch


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path)
    parser.add_argument("target", type=Path)
    parser.add_argument("patch", type=Path)
    parser.add_argument("base_code", type=int)
    args = parser.parse_args()
    old, new, patch = make_patch(args.base, args.target)
    if len(patch) >= len(new):
        parser.exit("The full APK is smaller than this patch. Use the full APK.\n")
    args.patch.write_bytes(patch)
    print(json.dumps({
        "baseCode": args.base_code,
        "baseSha256": hashlib.sha256(old).hexdigest(),
        "sha256": hashlib.sha256(patch).hexdigest(),
        "bytes": len(patch),
    }))


if __name__ == "__main__":
    main()
