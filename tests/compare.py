"""Vergleich synthetischer Downloads beider Testläufe, unabhängig von ZIP-Zeitstempeln."""
from pathlib import Path
from zipfile import ZipFile
import re
from pdf_pages import pages

root = Path(__file__).resolve().parents[1] / "test-output"
for extension in [".xlsx", "_Legacy.xlsx", ".html", ".pdf"]:
    filename = "Spesenabrechnung_Test_Person" + extension
    old, new = (root / d / filename for d in ("original", "dist"))
    if extension.endswith(".xlsx"):
        with ZipFile(old) as a, ZipFile(new) as b:
            assert set(a.namelist()) == set(b.namelist())
            for path in a.namelist():
                if path != "xl/media/image2.png":
                    assert a.read(path) == b.read(path), path
        print(filename, "identische Inhalte außer separat gezeichneter Signatur")
    elif extension == ".html":
        def normalized(file):
            return re.sub(r'<img class="sg" src="[^"]+"', '<img class="sg"', file.read_text())
        policy = """<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; img-src data:">"""
        assert normalized(new).count(policy) == 1
        assert normalized(old) == normalized(new).replace(policy, '')
        print(filename, "identischer HTML-Text außer Signaturbild und zusätzlicher geprüfter CSP")
    else:
        for (size_a, a), (size_b, b) in zip(pages(old), pages(new), strict=True):
            assert size_a == size_b
            difference = sum(abs(i-j) for i, j in zip(a, b, strict=True)) / len(a)
            print(filename, "mittlere absolute Farbabweichung je Kanal", round(difference, 3), "von 255")
            assert difference < 2, "Sichtprüfung erforderlich"
