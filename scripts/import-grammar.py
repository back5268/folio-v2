"""Convert the Folio handbook and verify every Word paragraph in reading order."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

OUTPUT = Path(__file__).resolve().parents[1] / "Folio_Grammar_Reference.json"
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"

# First numbered topic in each navigation group. Word page headings are retained
# separately because some span more than one group, or split one across pages.
GROUPS = {
    1: "Cấu trúc câu và đại từ",
    5: "Danh từ, mạo từ và lượng từ",
    9: "Giới từ và câu hỏi",
    13: "Các thì trong tiếng Anh",
    20: "Động từ khuyết thiếu",
    21: "Tính từ, trạng từ và so sánh",
    23: "Too, enough, very, so và such",
    24: "To V và V-ing",
    25: "Câu điều kiện",
    26: "Liên từ và mệnh đề quan hệ",
    28: "Câu bị động",
    29: "Các cấu trúc ngữ pháp thường dùng",
}


def text(node):
    return "".join(t.text or "" for t in node.iter(W + "t"))


def table(node):
    columns, *rows = [[text(c) for c in row.findall(W + "tc")] for row in node.findall(W + "tr")]
    if not rows or any(len(r) != len(columns) for r in rows):
        raise ValueError(f"Invalid table: {columns}")
    return {"columns": columns, "rows": rows}


def paragraphs(data):
    yield data["heading"]
    yield from data["symbols"]
    for group in data["groups"]:
        for section in group["sections"]:
            if "heading" in section:
                yield section["heading"]
            yield section["title"]
            for block in section["blocks"]:
                if isinstance(block, str):
                    yield block
                else:
                    yield from block["columns"]
                    for row in block["rows"]:
                        yield from row
    for page in data["verbs"]:
        yield page["heading"]
        yield from page["columns"]
        for row in page["rows"]:
            yield from row
    yield data["rules"]["heading"]
    for section in data["rules"]["sections"]:
        yield section["title"]
        yield from section["blocks"]


def convert(path):
    with ZipFile(path) as doc:
        body = ElementTree.fromstring(doc.read("word/document.xml")).find(W + "body")
    data = dict(heading=text(body[0]), symbols=list(map(text, body[1:3])), groups=[], verbs=[])
    heading = None
    numbers = []
    for node in body[3:]:
        if node.tag == W + "sectPr":
            continue
        style = node.find(f"{W}pPr/{W}pStyle")
        kind = style.get(W + "val") if style is not None else None
        if kind == "Heading1":
            heading = text(node)
            if heading.startswith("20 quy tắc"):
                data["rules"] = dict(heading=heading, sections=[])
                heading = None
        elif kind == "Heading2":
            section = dict(title=text(node), blocks=[])
            if "rules" in data:
                data["rules"]["sections"].append(section)
                continue
            number, title = text(node).split(". ", 1)
            first = int(number.split("–")[0])
            if first in GROUPS:
                data["groups"].append(dict(title=GROUPS[first], sections=[]))
            if heading:
                section["heading"], heading = heading, None
            if number.isdigit():
                section["topic"] = first
                numbers.append(first)
            data["groups"][-1]["sections"].append(section)
        elif node.tag == W + "tbl":
            block = table(node)
            if heading and heading.startswith("Động từ bất quy tắc"):
                data["verbs"].append(dict(heading=heading, **block))
                heading = None
                continue
            # 13–16, 17–18 and 29–32 share comparison tables in the source.
            if "topic" not in section:
                block["topics"] = {}
                for i, row in enumerate(block["rows"]):
                    match = re.match(r"^(\d+)\. ", row[0])
                    if match:
                        numbers.append(int(match[1]))
                        block["topics"][i] = numbers[-1]
            section["blocks"].append(block)
        elif node.tag == W + "p":
            section["blocks"].append(text(node))
        else:
            raise ValueError(node.tag)

    rules = [int(s.split(". ")[0]) for g in data["rules"]["sections"] for s in g["blocks"]]
    if numbers != list(range(1, 37)) or rules != list(range(1, 21)):
        raise ValueError("Incomplete topic or rule sequence")
    if sum(len(p["rows"]) for p in data["verbs"]) != 60 or any(
        p["columns"] != ["V1", "V2", "V3", "Nghĩa"] for p in data["verbs"]
    ):
        raise ValueError("Unexpected irregular verb table")
    rebuilt = list(paragraphs(data))
    if rebuilt != list(map(text, body.iter(W + "p"))):
        raise ValueError("Word text differs from the converted reference")
    print(len(rebuilt), "paragraphs verified.", hashlib.sha256(path.read_bytes()).hexdigest())
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n"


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
