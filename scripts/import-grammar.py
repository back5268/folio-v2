"""Convert the supplied Folio reference using only Python's standard library."""
import argparse
import hashlib
import json
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

OUTPUT = Path(__file__).resolve().parents[1] / "Folio_Grammar_Reference.json"
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


def text(node):
    return "".join(t.text or "" for t in node.iter(W + "t"))


def convert(path):
    with ZipFile(path) as doc:
        body = ElementTree.fromstring(doc.read("word/document.xml")).find(W + "body")
        rels = ElementTree.fromstring(doc.read("word/_rels/document.xml.rels"))
    targets = {r.get("Id"): r.get("Target") for r in rels}
    links = {text(a): targets[a.get(R + "id")] for a in body.iter(W + "hyperlink")}
    pages = list(body)
    result = dict(zip(("title", "intro", "symbols", "scope"), map(text, pages[:4])))
    result["references"] = links
    parts = result["parts"] = []
    for el in pages[4:]:
        if el.tag == W + "sectPr":
            continue
        style = el.find(W + "pPr/" + W + "pStyle")
        if style is not None and style.get(W + "val") == "Heading1":
            part = {"level": ("A1", "A2", "appendix")[len(parts)], "heading": text(el), "groups": []}
            parts.append(part)
        elif style is not None and style.get(W + "val") == "Heading2":
            number, title = text(el).split(". ", 1)
            group = {"number": int(number), "title": title, "topics": []}
            part["groups"].append(group)
        elif el.tag == W + "tbl":
            header, *rows = el.findall(W + "tr")
            columns = list(map(text, header.findall(W + "tc")))
            if columns != result.setdefault("columns", columns):
                raise ValueError("Unexpected table headings")
            for row in rows:
                title, detail = row.findall(W + "tc")
                lines = list(map(text, detail.findall(W + "p")))
                topic = {"title": text(title), "formula": lines[0]}
                if len(lines) > 1:
                    topic["usage"] = lines[1]
                if len(lines) > 2:
                    if not lines[2].startswith("VD: "):
                        raise ValueError(topic["title"])
                    topic["example"] = lines[2][4:]
                group["topics"].append(topic)
        elif el.tag == W + "p":
            result["closing"] = text(el)
        else:
            raise ValueError(el.tag)

    # Reconstruct the entire ordered paragraph stream, including repeated headers.
    rebuilt = [result[key] for key in ("title", "intro", "symbols", "scope")]
    for part in parts:
        rebuilt.append(part["heading"])
        for group in part["groups"]:
            rebuilt.append(f"{group['number']}. {group['title']}")
            rebuilt.extend(result["columns"])
            for topic in group["topics"]:
                rebuilt.extend((topic["title"], topic["formula"]))
                if "usage" in topic:
                    rebuilt.append(topic["usage"])
                if "example" in topic:
                    rebuilt.append("VD: " + topic["example"])
    rebuilt.append(result["closing"])
    if rebuilt != list(map(text, body.iter(W + "p"))):
        raise ValueError("Word text differs from the converted reference")
    print(len(rebuilt), "paragraphs verified.", hashlib.sha256(path.read_bytes()).hexdigest())
    return json.dumps(result, ensure_ascii=False, indent=2) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("docx", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    content = convert(args.docx)
    if args.check:
        if OUTPUT.read_text(encoding="utf-8") != content:
            raise SystemExit(f"{OUTPUT.name} does not match the source")
    else:
        OUTPUT.write_text(content, encoding="utf-8")
