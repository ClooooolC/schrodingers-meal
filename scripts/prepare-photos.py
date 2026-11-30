import json
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'data-sources/photos.json').read_text(encoding='utf-8'))
base_bytes = sum(p.stat().st_size for p in (root / 'miniprogram').rglob('*') if p.is_file() and 'assets/photos/' not in p.as_posix())
photo_budget = max(160_000, 1_950_000 - base_bytes)
target_bytes = min(12_000, max(1000, photo_budget // max(1, len(manifest))))
summary = []
for record in manifest:
    output = root / 'miniprogram' / record['localPath'].lstrip('/')
    output.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(root / record['originalFile']) as image:
        original = ImageOps.exif_transpose(image).convert('RGB')
        encoded = None
        for side in [240, 224, 192, 160, 128, 112, 96, 80]:
            picture = ImageOps.fit(original, (side, side), method=Image.Resampling.LANCZOS)
            for quality in [78, 68, 58, 48, 38, 28]:
                buffer = BytesIO()
                picture.save(buffer, 'JPEG', quality=quality, optimize=True)
                encoded = buffer.getvalue()
                if len(encoded) <= target_bytes:
                    break
            if len(encoded) <= target_bytes:
                break
        output.write_bytes(encoded)
        summary.append({'path': record['localPath'], 'width': side, 'height': side, 'bytes': len(encoded), 'quality': quality})
(root / 'data-sources/photo-size-report.json').write_text(json.dumps({'targetBytesPerImage': target_bytes, 'photos': summary, 'totalPhotoBytes': sum(x['bytes'] for x in summary)}, ensure_ascii=False, indent=2), encoding='utf-8')
photo_directory = (root / 'miniprogram/assets/photos').resolve()
expected = {Path(record['localPath']).name for record in manifest}
old_generated_names = {'dish-3.jpg', 'dish-5.jpg', 'dish-10.jpg', 'dish-11.jpg', 'dish-12.jpg', 'dish-14.jpg', 'dish-15.jpg', 'dish-18.jpg'}
for name in old_generated_names - expected:
    old = photo_directory / name
    if old.exists():
        assert old.resolve().parent == photo_directory
        old.unlink()
print(f'Prepared {len(manifest)} square dish photos; {sum(x["bytes"] for x in summary)} bytes total.')
