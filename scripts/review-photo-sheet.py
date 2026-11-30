import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
root = Path(__file__).resolve().parent.parent
rows = json.loads((root / 'data-sources/photo-candidates.json').read_text(encoding='utf-8'))
commons_file = root / 'data-sources/photo-candidates-commons.json'
if commons_file.exists():
    rows += json.loads(commons_file.read_text(encoding='utf-8'))
(root / 'data-sources/photo-review-index.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding='utf-8')
out = root / 'test-results/photo-review'
if len(sys.argv) > 1 and sys.argv[1] == 'web':
    rows = json.loads((root / 'data-sources/photo-candidates-web.json').read_text(encoding='utf-8'))
    (root / 'data-sources/photo-review-web-index.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding='utf-8')
    out = root / 'test-results/photo-review-web'
out.mkdir(parents=True, exist_ok=True)
font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 14)
for batch in range(0, len(rows), 48):
    group = rows[batch:batch + 48]
    board = Image.new('RGB', (8 * 160, 6 * 182), '#f7f6f1')
    draw = ImageDraw.Draw(board)
    for offset, record in enumerate(group):
        index = batch + offset
        x, y = (offset % 8) * 160, (offset // 8) * 182
        try:
            with Image.open(root / record['originalFile']) as image:
                thumb = ImageOps.fit(ImageOps.exif_transpose(image).convert('RGB'), (152, 143), Image.Resampling.LANCZOS)
                board.paste(thumb, (x + 4, y + 4))
        except Exception as error:
            draw.text((x + 4, y + 50), 'DECODE ERROR', fill='red', font=font)
        draw.text((x + 5, y + 148), f'{index:03} {record["title"][:9]}', fill='#31402c', font=font)
    file = out / f'sheet-{batch // 48 + 1}.jpg'
    board.save(file, quality=90)
    print(file)
