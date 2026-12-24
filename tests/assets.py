"""Nur Testressourcen der ursprünglichen HTML-Maske. Kein automatischer Download."""
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache"
SOURCE = ROOT / "original/Spesenabrechnung Eingabemaske.html"
ASSETS = {
    "tailwind.js": ("https://cdn.tailwindcss.com/",
                    "176e894661aa9cdc9a5cba6c720044cbbf7b8bd80d1c9a142a7c24b1b6c50d15"),
    "html2pdf.js": ("https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js",
                    "85e6ee9ce246e3ae4424313f7e46a5ed860a28d757811de8dc9c43f306049d65"),
    "signature_pad.js": ("https://cdn.jsdelivr.net/npm/signature_pad@4.1.7/dist/signature_pad.umd.min.js",
                         "ffc6bfdd82e7ed4941c7da170f1a6ae4be3b7cb1036f6f60edb09617a868e7a4"),
    "jszip.js": ("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js",
                 "acc7e41455a80765b5fd9c7ee1b8078a6d160bbbca455aeae854de65c947d59e"),
}


def checked(data, expected):
    digest = sha256(data).hexdigest()
    if digest != expected:
        raise ValueError(f"Abweichende SHA-256-Prüfsumme {digest}, erwartet {expected}")
    return data


def original():
    checksum = (ROOT / "original/SHA256SUMS").read_text().split()[0]
    return checked(SOURCE.read_bytes(), checksum)


def scripts():
    return {url: checked((CACHE / name).read_bytes(), digest)
            for name, (url, digest) in ASSETS.items()}


if __name__ == "__main__":
    CACHE.mkdir(exist_ok=True)
    for name, (url, digest) in ASSETS.items():
        target = CACHE / name
        if not target.exists():
            with urlopen(url, timeout=30) as response:
                target.write_bytes(checked(response.read(2_000_000), digest))
        checked(target.read_bytes(), digest)
        print("OK", name)
