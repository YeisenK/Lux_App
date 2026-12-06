#!/usr/bin/env python3
"""Impone un PDF de páginas media carta en un folleto (cuadernillo grapado) sobre hojas carta apaisadas.

Uso: impose_booklet.py entrada.pdf salida.pdf
Rellena con páginas en blanco hasta múltiplo de 4 (las blancas van antes de la contraportada).
Imprimir a doble cara volteando por el borde corto.
"""
import sys
from pypdf import PdfReader, PdfWriter, PageObject, Transformation

src, dst = sys.argv[1], sys.argv[2]
r = PdfReader(src)
pages = list(r.pages)
w = float(pages[0].mediabox.width)
h = float(pages[0].mediabox.height)
n = len(pages)
total = (n + 3) // 4 * 4
blank = PageObject.create_blank_page(width=w, height=h)
# Las blancas se insertan antes de la última página (contraportada).
seq = pages[:-1] + [blank] * (total - n) + pages[-1:]

out = PdfWriter()
for i in range(total // 4):
    for left, right in ((total - 1 - 2 * i, 2 * i), (2 * i + 1, total - 2 - 2 * i)):
        sheet = PageObject.create_blank_page(width=2 * w, height=h)
        sheet.merge_transformed_page(seq[left], Transformation().translate(0, 0))
        sheet.merge_transformed_page(seq[right], Transformation().translate(w, 0))
        out.add_page(sheet)
out.add_metadata({'/Title': 'La Santa Misa — folleto para imprimir', '/Author': 'Lux'})
with open(dst, 'wb') as f:
    out.write(f)
print(f'{n} páginas → {total} ({total - n} en blanco) → {total // 2} caras, {total // 4} hojas')
