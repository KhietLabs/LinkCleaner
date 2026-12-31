import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
source = root / "extension"
version = json.loads((source / "manifest.json").read_text())["version"]
expected = {
    "manifest.json",
    "clean.mjs",
    "qr.mjs",
    "panel.css",
    "panel.html",
    "panel.mjs",
    "worker.js",
    "icons/16.png",
    "icons/32.png",
    "icons/48.png",
    "icons/128.png",
}
files = sorted(source.rglob("*"))
if any(p.is_symlink() or p.is_junction() for p in [source, *files]):
    raise ValueError("Unexpected linked runtime input")
if {p.relative_to(source).as_posix() for p in files if p.is_file()} != expected:
    raise ValueError("Review the extension file list before packaging")
if version != json.loads((root / "package.json").read_bytes())["version"]:
    raise ValueError("Manifest version differs from package")
for platform in ("chromium", "firefox"):
    firefox = platform == "firefox"
    dest = (
        root
        / "release"
        / (f"LinkCleaner-{version}" + ("-firefox.xpi" if firefox else ".zip"))
    )
    dest.parent.mkdir(exist_ok=True)
    with ZipFile(dest, "w") as archive:
        for path in files:
            if not path.is_file():
                continue
            data = path.read_bytes()
            if firefox and path.name == "manifest.json":
                manifest = json.loads(data)
                manifest["background"] = {"scripts": ["worker.js"]}
                manifest["browser_specific_settings"] = {
                    "gecko": {
                        "id": "linkcleaner@softwarefactory.local",
                        "strict_min_version": "153.0",
                        "data_collection_permissions": {"required": ["none"]},
                    }
                }
                data = json.dumps(manifest, indent=2).encode()
            info = ZipInfo(
                path.relative_to(source).as_posix(), date_time=(2020, 1, 1, 0, 0, 0)
            )
            archive.writestr(info, data, compress_type=ZIP_DEFLATED)
    with ZipFile(dest) as archive:
        if archive.testzip() or sorted(archive.namelist()) != sorted(expected):
            raise ValueError("Invalid browser archive")
    print(dest.name, dest.stat().st_size, "bytes")
