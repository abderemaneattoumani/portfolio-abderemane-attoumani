import sys
from PIL import Image
out,cols,*f=sys.argv[1:]; cols=int(cols); ims=[Image.open(x) for x in f]; w=1600//cols; h=int(ims[0].height*w/ims[0].width)
W=Image.new('RGB',(w*cols,h*-(-len(f)//cols)))
for i,m in enumerate(ims): W.paste(m.resize((w,h)),(i%cols*w,i//cols*h))
W.save(out,quality=85)
