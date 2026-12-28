from PIL import Image, ImageDraw, ImageFont
im = Image.new("RGB", (1200,630), "#111111")
d = ImageDraw.Draw(im)
font = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
bold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def f(n, heavy=False): return ImageFont.truetype(bold if heavy else font,n)
gold = "#e9b52f"
icon = Image.open("build/icon.ico").convert("RGBA")
icon.thumbnail((110,110), Image.Resampling.LANCZOS)
im.paste(icon,(72,70),icon)
d.text((200,99),"GALBOARD",font=f(48,True),fill=gold)
d.text((72,226),"Space for your",font=f(76,True),fill="#f5f5f5")
d.text((72,315),"thoughts.",font=f(76,True),fill="#f5f5f5")
d.text((76,445),"Infinite Visual Workspace",font=f(32),fill=gold)
d.text((76,540),"LOCAL-FIRST  /  CREATED BY GALINA CHUDINOVA",font=f(19),fill="#aaaaaa")
d.rounded_rectangle((820,190,1150,480),radius=18,fill="#1b1b1b",outline="#414141",width=2)
for y in range(220,465,20):
    for x in range(840,1140,20): d.ellipse((x,y,x+2,y+2),fill="#414141")
d.rounded_rectangle((850,250,1010,350),radius=7,fill="#333333",outline=gold,width=2)
d.rectangle((866,268,994,334),fill="#a17c35")
d.polygon([(866,334),(912,285),(945,319),(967,299),(994,334)],fill="#55442c")
d.rounded_rectangle((970,365,1120,440),radius=7,fill="#292929",outline="#666666")
d.text((982,380),"Ideas",font=f(21,True),fill="#eeeeee")
d.line((982,417,1095,417),fill="#888888",width=3)
im.save("_site/social-preview.png",optimize=True)
