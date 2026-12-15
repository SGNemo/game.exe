"""Erzeugt desktop/build/icon.png (256x256) aus dem Krümel-Sprite. Aufruf: python3 desktop/make_icon.py"""
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parent
sheet = Image.open(root.parent / 'assets' / 'sprites' / 'krumel.png').convert('RGBA')
frame = sheet.crop((12 * 16, 0, 13 * 16, 16))  # Jubel-Pose
bbox = frame.getbbox()
frame = frame.crop(bbox)
icon = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
d = ImageDraw.Draw(icon)
# Pixel-Kachel: dunkles Lila mit hellem Rand (keine runden Ecken, Stil wie die UI)
d.rectangle((8, 8, 247, 247), fill=(42, 26, 66, 255), outline=(255, 200, 90, 255), width=8)
d.rectangle((24, 176, 231, 231), fill=(70, 46, 96, 255))
scale = min(180 // frame.width, 170 // frame.height)
big = frame.resize((frame.width * scale, frame.height * scale), Image.NEAREST)
icon.alpha_composite(big, ((256 - big.width) // 2, 196 - big.height))
icon.save(root / 'build' / 'icon.png')
print('build/icon.png geschrieben')
