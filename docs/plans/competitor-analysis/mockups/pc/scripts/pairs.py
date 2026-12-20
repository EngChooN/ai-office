from PIL import Image, ImageDraw, ImageFont
import os
M = {'01-approval-mail':('before','after'),'02-keep-awake':('before','after-on'),'03-office-bubble-answer':('before-hover','after'),
 '04-refine-instruction':('before','after-draft'),'05-connect-by-place':('before-phone','after-wifi'),'07-first-task-examples':('before','after-a'),
 '08-schedule-results-in-queue':('before-schedule','after'),'09-usage-plain-words':('before','after-a'),'10-file-to-plan':('before','after'),
 '11-layout-file':('before-decorate','after-drawer'),'12-company-info':('before-settings','after-saved')}
try: F = ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc', 26)
except Exception: F = None
for d,(b,a) in M.items():
  for w in (1400,1024):
    A=Image.open(f'{d}/{b}-{w}.png').convert('RGB'); B=Image.open(f'{d}/{a}-{w}.png').convert('RGB')
    gap=24; top=48; c=Image.new('RGB',(A.width+B.width+gap, max(A.height,B.height)+top),'white'); dr=ImageDraw.Draw(c)
    c.paste(A,(0,top)); c.paste(B,(A.width+gap,top))
    dr.text((10,10),'지금',fill='black',font=F); dr.text((A.width+gap+10,10),'바뀐 모습(시안)',fill=(31,91,214),font=F)
    c.save(f'{d}/pair-{w}.png', optimize=True)
print('ok')
