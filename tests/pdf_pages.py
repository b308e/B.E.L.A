"""Nur für lokale synthetische Referenzdateien. Externe Poppler-Werkzeuge."""
import os
import re
import subprocess


def run(*args):
    return subprocess.check_output(args, timeout=30, env={**os.environ, 'LC_ALL':'C'})


def pages(path):
    info = run('pdfinfo', path).decode('utf-8', 'replace')
    number = int(re.search(r'^Pages:\s+(\d+)', info, re.M)[1])
    if not 1 <= number <= 20:
        raise ValueError('Unerwartete Seitenzahl im PDF-Test')
    for nr in range(1, number+1):
        selection = ['-f',str(nr),'-l',str(nr)]
        meta = run('pdfinfo', *selection, path).decode('utf-8', 'replace')
        size = re.search(r'size:\s+([\d.]+) x ([\d.]+) pts', meta)
        width, height = (float(size[i]) for i in [1,2])
        if max(width,height) > 1200:
            raise ValueError('Unerwartete Seitengröße')
        ppm = run('pdftoppm', *selection, '-singlefile', '-r', '72', path)
        kind, dimensions, depth, pixels = ppm.split(b'\n', 3)
        w,h = map(int,dimensions.split())
        if kind != b'P6' or depth != b'255' or len(pixels) != w*h*3:
            raise ValueError('Unerwartetes Pixelbild')
        yield (width,height),pixels
