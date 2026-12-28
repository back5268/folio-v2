"""Audit the original Word edition or extract it for comparison with the edited handbook."""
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


# These rows start with a formula in Word instead of a topic name.
FORMULA_TITLES = {
    17: "Tương lai đơn",
    18: "Be going to",
    29: "Spend và Take",
    30: "Prepare",
    31: "Experience",
    32: "Need và Want",
}


def split_section(section):
    if "topic" in section:
        return [section]

    comparison, *notes = section["blocks"]
    topics = {}
    for cells in comparison["rows"]:
        match = re.match(r"^(\d+)\. (.+)$", cells[0])
        if not match:
            if not topics:
                raise ValueError(f"Unnumbered first row: {cells}")
            block["rows"].append(cells)
            continue

        number = int(match[1])
        if number in FORMULA_TITLES:
            title = f"{number}. {FORMULA_TITLES[number]}"
            block = dict(columns=comparison["columns"], rows=[[match[2], *cells[1:]]])
        else:
            # Turn each tense into a two-column list of the three forms.
            title = cells[0]
            forms = comparison["columns"][1:]
            rows = list(zip(forms, cells[1:], strict=True))
            block = dict(columns=["Dạng câu", "Công thức"], rows=rows)
        topics[number] = dict(topic=number, title=title, blocks=[block])

    if "heading" in section:
        next(iter(topics.values()))["heading"] = section["heading"]
    if 13 in topics:
        simple, continuous, spelling, past, when = notes
        past_simple, past_continuous, be = re.split(r"(?<=\.) ", past)
        topics[13]["blocks"].append(simple)
        topics[14]["blocks"].extend([continuous, spelling])
        topics[15]["blocks"].append(past_simple + " " + be)
        topics[16]["blocks"].extend([past_continuous, when])
    elif notes:
        raise ValueError(f"Unassigned notes: {notes}")
    return list(topics.values())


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
            number = text(node).split(". ", 1)[0]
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
                for row in block["rows"]:
                    match = re.match(r"^(\d+)\. ", row[0])
                    if match:
                        numbers.append(int(match[1]))
            section["blocks"].append(block)
        elif node.tag == W + "p":
            section["blocks"].append(text(node))
        else:
            raise ValueError(node.tag)

    rules = [int(s.split(". ")[0]) for g in data["rules"]["sections"] for s in g["blocks"]]
    if numbers != list(range(1, len(numbers) + 1)) or rules != list(range(1, 21)):
        raise ValueError("Incomplete topic or rule sequence")
    if sum(len(p["rows"]) for p in data["verbs"]) != 60 or any(
        p["columns"] != ["V1", "V2", "V3", "Nghĩa"] for p in data["verbs"]
    ):
        raise ValueError("Unexpected irregular verb table")
    rebuilt = list(paragraphs(data))
    if rebuilt != list(map(text, body.iter(W + "p"))):
        raise ValueError("Word text differs from the converted reference")
    # Verify the exact Word stream first, then publish one section per topic.
    for group in data["groups"]:
        group["sections"] = [topic for s in group["sections"] for topic in split_section(s)]
    topics = {s["topic"]: s for g in data["groups"] for s in g["sections"]}
    if list(topics) != numbers:
        raise ValueError("Incorrect topic order after splitting tables")
    # The last future comparison row describes a present continuous arrangement.
    future = topics[18]["blocks"][0]
    if future["rows"][-1][0] != "S + be + V-ing":
        raise ValueError("Unexpected future comparison")
    topics[14]["blocks"].append(dict(columns=future["columns"], rows=[future["rows"].pop()]))
    print(len(rebuilt), "paragraphs verified.", hashlib.sha256(path.read_bytes()).hexdigest())
    return data


def verify_edition(path, original):
    handbook = json.loads(OUTPUT.read_text(encoding="utf-8"))
    if handbook["sources"]["word"] != hashlib.sha256(path.read_bytes()).hexdigest():
        raise ValueError("Word source changed. Review differences before editing the handbook.")
    # The edited edition reorganises tables. Every original bookmark must still resolve.
    sections = {s["id"]: s for group in handbook["groups"] for s in group["sections"]}
    group_ids = {g["id"] for g in handbook["groups"]}
    for number, group in enumerate(original["groups"], 1):
        if f"group-{number}" not in group_ids:
            raise ValueError(f"Missing group-{number}")
        for source in group["sections"]:
            prefix = f'topic-{source["topic"]}'
            anchors = {block["id"] for block in sections[prefix]["blocks"]}
            anchors.update(row["id"] for b in sections[prefix]["blocks"] for row in b.get("rows", []))
            for index, block in enumerate(source["blocks"]):
                key = f"{prefix}-{index}"
                expected = {key} if isinstance(block, str) else {
                    f"{key}-{r}" for r in range(len(block["rows"]))
                }
                if not expected <= anchors:
                    raise ValueError(f"Missing bookmarks: {expected - anchors}")
    if handbook["verbs"]["rows"] != [r for page in original["verbs"] for r in page["rows"]]:
        raise ValueError("Check irregular verbs against Word")
    if [b["text"] for s in handbook["rules"]["sections"] for b in s["blocks"]] != [
        b for s in original["rules"]["sections"] for b in s["blocks"]
    ]:
        raise ValueError("Check quick rules against Word")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("docx", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    content = convert(args.docx)
    if args.check:
        verify_edition(args.docx, content)
    else:
        # Do not replace the curated handbook with the historic source.
        preview = OUTPUT.with_suffix(".word.json")
        preview.write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print("Word snapshot:", preview)
