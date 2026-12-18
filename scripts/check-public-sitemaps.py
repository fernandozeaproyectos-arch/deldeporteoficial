"""Read-only post-release check. Run with python3 scripts/check-public-sitemaps.py."""
from urllib.request import urlopen
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

BASE = "https://deldeporte.com/"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
IMAGE = "{http://www.google.com/schemas/sitemap-image/1.1}"


def read(url):
    if not url.startswith(BASE):
        raise ValueError("Unexpected sitemap host")
    with urlopen(url, timeout=30) as response:
        return ET.parse(response).getroot()


def check():
    maps = read(BASE + "sitemap.xml").findall(NS + "sitemap/" + NS + "loc")
    if not maps:
        raise ValueError("Empty index")
    errors = 0
    for link in maps:
        root = read(link.text)
        pages = root.findall(NS + "url")
        images = root.findall(".//" + IMAGE + "image/" + IMAGE + "loc")
        if root.tag != NS + "urlset" or len(pages) > 50000:
            errors += 1
        for node in pages:
            if not node.findtext(NS + "loc", "").startswith(BASE):
                errors += 1
        for image in images:
            url = urlsplit(image.text or "")
            if url.scheme != "https" or not url.hostname or url.username or url.password:
                errors += 1
        print(link.text, len(pages), "páginas,", len(images), "imágenes")
    print("Errores de estructura o dirección detectados", errors)
    return int(errors > 0)


if __name__ == "__main__":
    raise SystemExit(check())
