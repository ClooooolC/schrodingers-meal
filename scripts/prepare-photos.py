import json
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'data-sources/photos.json').read_text(encoding='utf-8'))
for record in manifest:
    output = root / 'miniprogram' / record['localPath'].lstrip('/')
    output.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(root / record['originalFile']) as image:
        picture = ImageOps.fit(ImageOps.exif_transpose(image).convert('RGB'), (480, 320), method=Image.Resampling.LANCZOS)
        picture.save(output, 'JPEG', quality=78, optimize=True)
print(f'Prepared {len(manifest)} attributed dish photos.')
