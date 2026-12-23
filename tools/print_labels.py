"""Print prototype QR labels on A4. Run sequentially with one local registry."""
import argparse
from pathlib import Path
import secrets
from urllib.parse import urlsplit
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base",required=True,help="Public HTTPS app URL, without a fragment")
    parser.add_argument("--count",type=int,default=20)
    parser.add_argument("--out",type=Path,required=True)
    parser.add_argument("--registry",type=Path,default=Path("issued.local.txt"))
    arg = parser.parse_args()
    url = urlsplit(arg.base)
    if (url.scheme!="https" or not url.hostname or "#" in arg.base or url.query
        or url.username or not arg.base.isascii() or any(c.isspace() for c in arg.base)):
        parser.error("Use a clean HTTPS URL without query, credentials or fragment.")
    if not 1<=arg.count<=1000 or arg.out.exists() or arg.out.resolve()==arg.registry.resolve():
        parser.error("Choose 1–1000 labels and a new output path.")
    used=set(arg.registry.read_text().splitlines()) if arg.registry.exists() else set()
    doc=canvas.Canvas(str(arg.out),pagesize=A4)
    doc.setTitle("Freshleaf | QR demo")
    size=100
    with arg.registry.open("a",encoding="ascii") as registry:
        for i in range(arg.count):
            code="FL-"+secrets.token_hex(4).upper()
            while code in used:
                code="FL-"+secrets.token_hex(4).upper()
            used.add(code)
            print(code,file=registry,flush=True)
            if i and i%20==0:doc.showPage()
            x=A4[0]*(0.5+(i%4))/4
            y=A4[1]-22-(i%20//4)*157
            doc.setFont("Helvetica-Bold",12)
            doc.drawCentredString(x,y-13,"Freshleaf")
            qr=QrCodeWidget(arg.base+"#"+code,barWidth=size,barHeight=size,barBorder=4,barLevel="M")
            drawing=Drawing(size,size)
            drawing.add(qr)
            renderPDF.draw(drawing,doc,x-size/2,y-size-18)
            doc.setFont("Courier-Bold",12)
            doc.drawCentredString(x,y-size-29,code)
    doc.save()

if __name__=="__main__":
    main()
