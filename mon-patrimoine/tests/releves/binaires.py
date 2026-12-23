"""Dessine les PDF décrits par pdf.mjs. Usage : python3 binaires.py plan.json dossier (reportlab)."""
import json, os, sys
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4

plan, sortie = json.load(open(sys.argv[1], encoding="utf-8")), sys.argv[2]
for chemin, p in plan.items():
    if p["moteur"] != "reportlab":
        continue
    cible = os.path.join(sortie, chemin)
    os.makedirs(os.path.dirname(cible), exist_ok=True)
    c = canvas.Canvas(cible, pagesize=A4, pageCompression=1, invariant=1)
    for page in p["pages"]:
        for x, y, taille, al, texte, gras in page:
            c.setFont("Helvetica-Bold" if gras else "Helvetica", taille)
            (c.drawRightString if al == "d" else c.drawString)(x, 842 - y, texte.replace("\u202f", "\u00a0"))
        c.showPage()
    c.save()

# Transformations : image de page, mots de passe
import io
from pypdf import PdfReader, PdfWriter
for chemin, p in plan.items():
    genre, cible = p.get("transforme"), os.path.join(sortie, chemin)
    if genre == "scan":
        import subprocess, tempfile
        from PIL import Image
        with tempfile.TemporaryDirectory() as t:
            subprocess.run(["pdftoppm", "-r", "70", "-gray", "-png", cible, os.path.join(t, "p")], check=True)
            im = Image.open(os.path.join(t, sorted(os.listdir(t))[0])).convert("L")
            j = io.BytesIO(); im.save(j, "JPEG", quality=35); j.seek(0)
            from reportlab.lib.utils import ImageReader
            c = canvas.Canvas(cible, pagesize=A4, invariant=1); c.drawImage(ImageReader(j), 0, 0, 595, 842); c.showPage(); c.save()
    elif genre:
        w = PdfWriter(clone_from=PdfReader(cible))
        w.encrypt(user_password="secret-test" if genre == "mot de passe" else "", owner_password="proprietaire-test", algorithm="RC4-128")
        w.write(cible)
