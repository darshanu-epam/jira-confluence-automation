"""Run static Single Responsibility checks against one instruction file."""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple


RULE_IDS = ["SRP-1", "SRP-2", "SRP-3", "SRP-4", "SRP-5", "SRP-6"]
GENERIC_TOKENS = {
    "a", "an", "and", "agent", "agents", "for", "from", "in", "instruction",
    "instructions", "of", "the", "to", "with",
}
ACTION_ALIASES = {
    "create": "create", "creates": "create", "created": "create", "creating": "create",
    "calculate": "calculate", "calculates": "calculate", "calculated": "calculate", "calculating": "calculate",
    "retrieve": "retrieve", "retrieves": "retrieve", "retrieved": "retrieve", "retrieving": "retrieve",
    "validate": "validate", "validates": "validate", "validated": "validate", "validating": "validate",
    "validation": "validate", "generate": "generate", "generates": "generate", "generated": "generate", "generating": "generate",
    "review": "review", "reviews": "review", "reviewed": "review", "reviewing": "review",
    "update": "update", "updates": "update", "updated": "update", "updating": "update",
    "write": "write", "writes": "write", "written": "write", "writing": "write",
    "run": "run", "runs": "run", "running": "run", "execute": "execute", "executes": "execute", "executing": "execute",
    "manage": "manage", "manages": "manage", "managed": "manage", "managing": "manage",
    "inspect": "inspect", "inspects": "inspect", "inspected": "inspect", "inspecting": "inspect",
    "collect": "collect", "collects": "collect", "collected": "collect", "collecting": "collect",
    "configure": "configure", "configures": "configure", "configured": "configure", "configuring": "configure",
    "build": "build", "builds": "build", "built": "build", "building": "build",
    "send": "send", "sends": "send", "sent": "send", "sending": "send",
    "test": "test", "tests": "test", "tested": "test", "testing": "test",
    "install": "install", "installs": "install", "installed": "install", "installing": "install",
    "document": "document", "documents": "document", "documented": "document", "documenting": "document",
    "verify": "verify", "verifies": "verify", "verified": "verify", "verifying": "verify",
    "parse": "parse", "parses": "parse", "parsed": "parse", "parsing": "parse",
    "analyze": "analyze", "analyzes": "analyze", "analyzed": "analyze", "analyzing": "analyze",
    "summarize": "summarize", "summarizes": "summarize", "summarized": "summarize", "summarizing": "summarize",
    "classify": "classify", "classifies": "classify", "classified": "classify", "classifying": "classify",
    "fetch": "fetch", "fetches": "fetch", "fetched": "fetch", "fetching": "fetch",
    "search": "search", "searches": "search", "searched": "search", "searching": "search",
    "add": "add", "adds": "add", "added": "add", "adding": "add",
    "remove": "remove", "removes": "remove", "removed": "remove", "removing": "remove",
    "compare": "compare", "compares": "compare", "compared": "compare", "comparing": "compare",
    "compose": "compose", "composes": "compose", "composed": "compose", "composing": "compose",
    "track": "track", "tracks": "track", "tracked": "track", "tracking": "track",
    "measure": "measure", "measures": "measure", "measured": "measure", "measuring": "measure",
    "produce": "produce", "produces": "produce", "produced": "produce", "producing": "produce",
}
STANDARD_HEADINGS = {
    "when to use", "invocation", "input format", "processing steps", "output", "output format",
    "handling errors", "presenting results", "constraints", "checklist", "metric definitions",
    "integration steps", "naming conventions", "quality checks", "success criteria",
    "understanding check", "troubleshooting", "next steps", "summary", "quiz",
}
CUSTOMIZATION_MARKERS = {
    "skills": re.compile(r"\bskills?\b", re.IGNORECASE),
    "hooks": re.compile(r"\bhooks?\b", re.IGNORECASE),
    "prompts": re.compile(r"\bprompts?\b", re.IGNORECASE),
    "custom agents": re.compile(r"\bcustom agents?\b", re.IGNORECASE),
    "VS Code": re.compile(r"\bvscode\b|\bvs code\b", re.IGNORECASE),
    "Cursor": re.compile(r"\bcursor\b", re.IGNORECASE),
    "Claude Code": re.compile(r"\bclaude code\b", re.IGNORECASE),
}


def tokens(value: str) -> List[str]:
    return re.findall(r"[a-z0-9]+", value.lower())


def meaningful_tokens(value: str) -> List[str]:
    return [
        ACTION_ALIASES.get(word, word)
        for word in tokens(value)
        if word not in GENERIC_TOKENS
    ]


def action_verbs(value: str) -> List[str]:
    return sorted({ACTION_ALIASES[word] for word in tokens(value) if word in ACTION_ALIASES})


def parse_frontmatter_description(content: str) -> str:
    match = re.match(r"\A---\s*\n(.*?)\n---\s*(?:\n|$)", content, re.DOTALL)
    if not match:
        return ""
    for line in match.group(1).splitlines():
        found = re.match(r"\s*description\s*:\s*(.*?)\s*$", line)
        if found:
            return found.group(1).strip().strip("\"'")
    return ""


def primary_label(content: str, file_path: Path) -> Tuple[str, Optional[str]]:
    headings = re.findall(r"(?m)^#\s+([^#\n].*?)\s*$", content)
    if headings:
        return headings[0].strip(), None
    stem = file_path.name[:-len(".agent.md")]
    label = re.sub(r"[-_]", " ", stem)
    return label, "No H1 heading; filename used as the primary-purpose label."


def in_scope(path: Path, instruction_root: Path) -> bool:
    try:
        path.relative_to(instruction_root)
    except ValueError:
        return False
    return path.name.endswith(".agent.md") and path.name != "main.agent.md"


def heading_lines(content: str) -> List[str]:
    content = re.sub(r"(?ms)^```[^\n]*\n.*?^```\s*", "", content)
    return [
        match.group(2).strip()
        for match in re.finditer(r"(?m)^(##|###)\s+(.+?)\s*$", content)
    ]


def make_check(rule_id: str, title: str, passed: bool, justification: str) -> Dict[str, str]:
    return {
        "id": rule_id,
        "rule": title,
        "status": "PASS" if passed else "FAIL",
        "justification": justification,
    }


def validate_file(path: Path, root: Path, rules_text: str) -> Dict[str, object]:
    required_ids = set(RULE_IDS)
    defined_ids = set(re.findall(r"(?m)^##\s+(SRP-\d+)\b", rules_text))
    if not required_ids.issubset(defined_ids):
        missing = ", ".join(sorted(required_ids - defined_ids))
        raise ValueError(f"Rules file is missing required rule definitions: {missing}")

    content = path.read_text(encoding="utf-8")
    content_without_fences = re.sub(r"(?ms)^```[^\n]*\n.*?^```\s*", "", content)
    instruction_root = (root / "instructions").resolve()
    resolved_path = path.resolve()
    valid_target = in_scope(resolved_path, instruction_root)
    label, label_note = primary_label(content_without_fences, resolved_path)
    description = parse_frontmatter_description(content)
    title_heads = re.findall(r"(?m)^#\s+([^#\n].*?)\s*$", content_without_fences)
    verbs = action_verbs(label)
    checks: List[Dict[str, str]] = []

    checks.append(make_check(
        "SRP-1",
        "Valid instruction target",
        valid_target,
        "Target is a standalone .agent.md file under instructions/ (the main catalog is excluded)."
        if valid_target else
        "Expected a standalone .agent.md file under instructions/; main.agent.md is a catalog, not a workflow instruction.",
    ))

    title_shape_ok = len(title_heads) <= 1 and len(verbs) == 1
    title_evidence = f"Primary-purpose label: {label!r}; detected action(s): {', '.join(verbs) or 'none'}."
    if label_note:
        title_evidence += f" {label_note}"
    checks.append(make_check(
        "SRP-2",
        "One primary intent",
        title_shape_ok,
        title_evidence if title_shape_ok else title_evidence + " Expected one H1 at most and exactly one recognized action.",
    ))

    stem = resolved_path.name[:-len(".agent.md")] if resolved_path.name.endswith(".agent.md") else resolved_path.stem
    stem_words = set(meaningful_tokens(stem))
    purpose_words = set(meaningful_tokens(label + " " + description))
    overlap = stem_words & purpose_words
    overlap_ratio = len(overlap) / len(stem_words) if stem_words else 0.0
    aligned = bool(stem_words) and overlap_ratio >= 0.5
    checks.append(make_check(
        "SRP-3",
        "Name and purpose alignment",
        aligned,
        f"Matched filename-purpose words: {', '.join(sorted(overlap)) or 'none'}; {len(overlap)}/{len(stem_words)} meaningful filename words overlap ({overlap_ratio:.0%}).",
    ))

    lower = content.lower()
    boundary_markers = [
        "when to use", "## scope", "## constraints", "## exceptions", "do not use", "not for",
        "use when asked", "when asked to", "when user asks", "if you are asked",
    ]
    found_markers = [marker for marker in boundary_markers if marker in lower]
    if description and len(verbs) == 1:
        found_markers.append("single-purpose frontmatter description")
    checks.append(make_check(
        "SRP-4",
        "Bounded applicability",
        bool(found_markers),
        "Found scope marker(s): " + ", ".join(found_markers) + "." if found_markers else
        "No recognized applicability, scope, exception, or out-of-scope marker was found.",
    ))

    primary_verb = verbs[0] if len(verbs) == 1 else None
    secondary_verbs = set()
    section_headings = heading_lines(content)
    for heading in section_headings:
        if heading.lower().strip() in STANDARD_HEADINGS:
            continue
        for verb in action_verbs(heading):
            if verb != primary_verb:
                secondary_verbs.add(verb)
    primitive_sections = set()
    for heading in section_headings:
        for marker, pattern in CUSTOMIZATION_MARKERS.items():
            if pattern.search(heading):
                primitive_sections.add(marker)
    broad_primitives = len(primitive_sections) >= 3
    cohesive = not secondary_verbs and not broad_primitives
    detail_parts = []
    if secondary_verbs:
        detail_parts.append("additional action verb(s) in section headings: " + ", ".join(sorted(secondary_verbs)))
    if broad_primitives:
        detail_parts.append("multiple customization primitive/platform headings: " + ", ".join(sorted(primitive_sections)))
    if not detail_parts:
        detail_parts.append("No secondary action headings or broad customization heading cluster detected.")
    checks.append(make_check(
        "SRP-5",
        "Supporting sections stay within one workflow",
        cohesive,
        " ".join(detail_parts) + " This is a heading-based scope heuristic.",
    ))

    line_count = len(content.splitlines())
    within_size = line_count <= 700
    checks.append(make_check(
        "SRP-6",
        "Decomposition signal",
        within_size,
        f"Instruction has {line_count} lines; authoring guidance sets a 700-line soft limit." +
        ("" if within_size else " Consider splitting it into focused instructions."),
    ))

    final_outcome = "PASS" if all(check["status"] == "PASS" for check in checks) else "FAIL"
    return {
        "file": resolved_path.relative_to(root.resolve()).as_posix(),
        "final_outcome": final_outcome,
        "assessment_note": "Static heuristic assessment; a human should review semantic scope, especially any failed heading-based signal.",
        "checks": checks,
    }


def escape_cell(value: str) -> str:
    return value.replace("|", "\\|").replace("\n", " ")


def markdown_section(result: Dict[str, object]) -> str:
    lines = [
        f"## `{result['file']}`",
        "",
        f"**Final outcome: {result['final_outcome']}**",
        "",
        str(result["assessment_note"]),
        "",
        "| Rule | Result | Justification |",
        "|---|---|---|",
    ]
    for check in result["checks"]:  # type: ignore[union-attr]
        lines.append(
            f"| {check['id']} — {escape_cell(check['rule'])} | {check['status']} | {escape_cell(check['justification'])} |"
        )
    return "\n".join(lines)


def write_report(report_path: Path, result: Dict[str, object], reset: bool, rules_path: Path) -> None:
    report_path.parent.mkdir(parents=True, exist_ok=True)
    if reset or not report_path.exists():
        header = (
            "# Instruction SRP Validation Results\n\n"
            f"Generated: {datetime.now(timezone.utc).isoformat()}\n"
            f"Rules: `{rules_path.as_posix()}`\n\n"
            "Each file is validated individually. PASS/FAIL results are static heuristic evidence, not a substitute for semantic review.\n"
        )
        report_path.write_text(header, encoding="utf-8")
    with report_path.open("a", encoding="utf-8") as report:
        report.write("\n\n" + markdown_section(result) + "\n")


def parse_args() -> argparse.Namespace:
    default_root = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description="Validate one instruction file against SRP rules.")
    parser.add_argument("instruction_file", type=Path, help="One .agent.md file to validate.")
    parser.add_argument("--root", type=Path, default=default_root, help="Workspace root directory.")
    parser.add_argument("--rules", type=Path, help="Rules file (default: instructions/validate-instructions-rules.md).")
    parser.add_argument("--report", type=Path, help="Append this file's result to a Markdown report.")
    parser.add_argument("--reset-report", action="store_true", help="Start a new report before appending this result.")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    root = args.root.resolve()
    instruction_path = args.instruction_file
    if not instruction_path.is_absolute():
        instruction_path = root / instruction_path
    rules_path = args.rules or Path("instructions/validate-instructions-rules.md")
    if not rules_path.is_absolute():
        rules_path = root / rules_path
    report_path = args.report
    if report_path is not None and not report_path.is_absolute():
        report_path = root / report_path

    try:
        rules_text = rules_path.read_text(encoding="utf-8")
        result = validate_file(instruction_path, root, rules_text)
    except (OSError, ValueError) as error:
        print(json.dumps({"file": str(instruction_path), "error": str(error)}, ensure_ascii=False))
        return 2

    if args.reset_report and report_path is None:
        print(json.dumps({"file": result["file"], "error": "--reset-report requires --report."}))
        return 2
    if report_path is not None:
        write_report(report_path, result, args.reset_report, rules_path.relative_to(root) if rules_path.is_relative_to(root) else rules_path)
        result["report"] = report_path.relative_to(root).as_posix() if report_path.is_relative_to(root) else str(report_path)

    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
