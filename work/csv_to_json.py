import csv
import json
from pathlib import Path


def csv_to_json(csv_path, json_path=None, encoding="utf-8-sig", indent=2):
    """Read a CSV file and convert its rows to a JSON array of objects.

    The first row is used as the keys. If json_path is given, the JSON is also
    written to that file. Returns the JSON string.
    """
    with open(csv_path, newline="", encoding=encoding) as f:
        rows = list(csv.DictReader(f))

    json_text = json.dumps(rows, indent=indent, ensure_ascii=False)

    if json_path is not None:
        Path(json_path).write_text(json_text, encoding="utf-8")

    return json_text


if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        sys.exit("Usage: python csv_to_json.py input.csv [output.json]")

    result = csv_to_json(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    if len(sys.argv) < 3:
        print(result)
