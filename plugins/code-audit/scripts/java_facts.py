#!/usr/bin/env python3
"""Facts about a Java code base, for the find-dead-code and improve-logging skills.

    java_facts.py unused  [ROOT] [--limit N]
    java_facts.py logging [ROOT] [--limit N]

It reads files and prints text; it never writes. The output lists candidates, not
findings: names are matched as words, without a compiler, so a name shared by two
methods hides an unused one, and callers outside ROOT are unknown.
"""
import argparse
import bisect
import collections
import os
import re
import subprocess
import sys

SKIP_DIRS = {".git", "node_modules", "target", "build", "out", "vendor", ".venv", ".gradle", ".idea"}
JVM = (".java", ".kt", ".kts", ".scala", ".groovy")
CONFIG = (".xml", ".yml", ".yaml", ".properties", ".json", ".conf", ".toml", ".graphqls", ".gradle",
          ".html", ".ftl", ".ftlh", ".jsp", ".jspx", ".vm", ".mustache", ".jrxml", ".sql", ".factories", ".imports")
DOCS = (".md", ".adoc", ".rst", ".txt")
MAX_BYTES = 2_000_000

# Annotations that make fields reachable without a reference in the source.
GENERATES_ACCESS = re.compile(r"@(?:Data|Getter|Setter|Value|Builder|SuperBuilder|AllArgsConstructor|"
                              r"RequiredArgsConstructor|Entity|Embeddable|MappedSuperclass|ConfigurationProperties|"
                              r"XmlRootElement|XmlAccessorType|Document|JsonAutoDetect)\b")
SERIALIZATION = {"serialVersionUID", "serialPersistentFields", "readObject", "writeObject", "readObjectNoData",
                 "readResolve", "writeReplace"}
MODIFIERS = {"public", "protected", "private", "static", "final", "abstract", "synchronized", "native", "default",
             "strictfp", "transient", "volatile", "sealed"}
NOT_A_TYPE = MODIFIERS | {"return", "new", "throw", "else", "case", "assert", "yield", "package", "import", "do", "record", "class",
                             "interface", "enum"}

MASK = re.compile(r'"""(?:\\.|[^\\])*?"""|"(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\'|//[^\n]*|/\*.*?\*/', re.S)
WORD = re.compile(r"[A-Za-z_$][\w$]*")
ANNOTATIONS = r"(?P<ann>(?:@[\w.]+(?:\((?:[^()]|\([^()]*\))*\))?\s+)*)"
MODS = r"(?P<mods>(?:(?:" + "|".join(sorted(MODIFIERS)) + r")\s+)*)"
TYPE = r"(?P<type>[\w.]+(?:<[^;{}()=]*>)?(?:\[\])*)"
METHOD = re.compile(r"(?m)^[ \t]*" + ANNOTATIONS + MODS + r"(?:<[^>{;()]*>+\s+)?" + TYPE +
                    r"\s+(?P<name>\w+)\s*\((?P<params>[^;{}]*?)\)\s*(?:throws\s+[\w.,\s]+)?[{;]")
FIELD = re.compile(r"(?m)^[ \t]*" + ANNOTATIONS + MODS + TYPE + r"\s+(?P<name>\w+)\s*[=;,]")
TOP_TYPE = re.compile(r"(?m)^" + ANNOTATIONS + r"(?:(?:public|final|abstract|sealed|non-sealed|strictfp)\s+)*"
                      r"(?P<kind>class|interface|enum|record|@interface)\s+(?P<name>\w+)(?P<rest>[^{;]*)")
ANY_IMPORT = re.compile(r"(?m)^\s*import\s[^;]*;")
IMPORT = re.compile(r"(?m)^\s*import\s+(static\s+)?([\w.]+)\.(\w+)\s*;")

CATCH = re.compile(r"\bcatch\s*\(\s*(?:final\s+)?(?P<type>[\w.|\s]+?)\s+(?P<var>\w+)\s*\)\s*\{")
LOG_CALL = re.compile(r"\b(?P<logger>\w*log(?:ger)?)\s*\.\s*(?P<level>trace|debug|info|warn|warning|error|fatal|severe)"
                      r"\s*\(", re.I)


def mask(source):
    """Blank out strings and comments, keeping every offset and line."""
    def blank(match):
        text = match.group(0)
        inner = re.sub(r"[^\n]", " ", text)
        return '"' + inner[1:-1] + '"' if text[0] in "\"'" else inner
    return MASK.sub(blank, source)


class Source:
    def __init__(self, path, text):
        self.path, self.raw, self.code = path, text, mask(text)
        self.starts = [0] + [m.end() for m in re.finditer("\n", text)]
        found = re.search(r"(?m)^\s*package\s+([\w.]+)\s*;", self.code)
        self.package = found.group(1) if found else ""

    def line(self, offset):
        return bisect.bisect_right(self.starts, offset)

    def at(self, offset):
        return f"{self.path}:{self.line(offset)}"

    def close(self, offset, pair="{}"):
        """Offset just after the bracket that closes the one opened before `offset`."""
        depth = 1
        for match in re.finditer("[" + re.escape(pair) + "]", self.code[offset:]):
            depth += 1 if match.group(0) == pair[0] else -1
            if depth == 0:
                return offset + match.end()
        return len(self.code)


def list_files(root):
    try:
        run = subprocess.run(["git", "-C", root, "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                             capture_output=True, check=True)
        names = [os.fsdecode(n) for n in run.stdout.split(b"\0") if n]
        if names:
            return sorted(names)
    except (OSError, subprocess.CalledProcessError):
        pass
    names = []
    for folder, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        names += [os.path.relpath(os.path.join(folder, f), root) for f in files]
    return sorted(names)


def read(root, name):
    path = os.path.join(root, name)
    try:
        if os.path.islink(path) or os.path.getsize(path) > MAX_BYTES:
            return None
        with open(path, encoding="utf-8", errors="replace") as handle:
            return handle.read()
    except OSError:
        return None


def is_test(path):
    parts = path.split("/")
    return any(re.fullmatch(r"(?:\w*[tT]ests?|testFixtures|androidTest|integration-?[tT]est|it)", p) for p in parts[:-1]) \
        or bool(re.search(r"(?:Test|Tests|IT|TestCase|Spec)\.\w+$", parts[-1]))


def squeeze(text, width=220):
    text = " ".join(text.split())
    return text if len(text) <= width else text[:width - 3] + "..."


def annotation_names(text):
    return re.findall(r"@([\w.]+)", text)


def show(title, rows, limit):
    print(f"\n== {title}: {len(rows)}")
    for row in rows[:limit]:
        print("  " + row)
    if len(rows) > limit:
        print(f"  ... {len(rows) - limit} more, use --limit to see them")


def dotted_names(text):
    """Class and package names. Splitting on tokens keeps long encoded strings fast."""
    return [t.strip(".") for t in re.findall(r"[\w.]+", text) if "." in t.strip(".")]


# ---------------------------------------------------------------- unused code

def unused(root, limit):
    java, others, configs, docs = [], [], {}, {}
    for name in list_files(root):
        services = "META-INF/" in name
        if not (name.endswith(JVM + CONFIG + DOCS) or services):
            continue
        text = read(root, name)
        if text is None:
            continue
        if name.endswith(".java"):
            java.append(Source(name, text))
        elif name.endswith(JVM):
            others.append((name, text))
        elif name.endswith(DOCS) and not services:
            docs[name] = text
        else:
            configs[name] = text

    main_words, test_words = collections.Counter(), collections.Counter()
    words = {}
    for source in java:
        words[source.path] = collections.Counter(WORD.findall(source.code))
        (test_words if is_test(source.path) else main_words).update(words[source.path])
    for name, text in others:
        (test_words if is_test(name) else main_words).update(WORD.findall(text))

    literals = {}   # word inside a Java string or config file -> first place it appears
    dotted = {}     # dotted name (class or package) -> first place it appears
    for source in java:
        for match in MASK.finditer(source.raw):
            if match.group(0)[0] == '"':
                for word in WORD.findall(match.group(0)):
                    literals.setdefault(word, source.at(match.start()))
                for name in dotted_names(match.group(0)):
                    dotted.setdefault(name, source.at(match.start()))
    for name, text in configs.items():
        for number, line in enumerate(text.splitlines(), 1):
            for word in WORD.findall(line):
                literals.setdefault(word, f"{name}:{number}")
            for found in dotted_names(line):
                dotted.setdefault(found, f"{name}:{number}")

    imports, javadoc_imports, private, methods, by_name, types, registered = [], [], [], [], [], [], []
    excluded = collections.Counter()
    main = [s for s in java if not is_test(s.path)]

    declared, declared_main = collections.Counter(), collections.Counter()
    parsed = {}
    for source in java:
        parsed[source.path] = [m for m in METHOD.finditer(source.code)
                               if m["type"] not in NOT_A_TYPE and m["name"] not in NOT_A_TYPE]
        names = [m["name"] for m in parsed[source.path]]
        declared.update(names)
        if not is_test(source.path):
            declared_main.update(names)

    for source in java:
        body = ANY_IMPORT.sub("", source.code)
        used = set(WORD.findall(body))
        raw_used = None
        for match in IMPORT.finditer(source.code):
            if match[3] in used:
                continue
            raw_used = raw_used or set(WORD.findall(ANY_IMPORT.sub("", source.raw)))
            row = f"{source.at(match.start(2))}  {match[2]}.{match[3]}"
            (javadoc_imports if match[3] in raw_used else imports).append(row)

    for source in main:
        top = TOP_TYPE.search(source.code)
        head = top["ann"] if top else ""
        counts = words[source.path]
        for match in FIELD.finditer(source.code):
            name = match["name"]
            if "private" not in match["mods"].split() or match["type"] in NOT_A_TYPE or counts[name] != 1:
                continue
            if match["ann"].strip() or GENERATES_ACCESS.search(source.code) or name in SERIALIZATION:
                excluded["private fields that an annotation or serialization may read"] += 1
                continue
            private.append(f"{source.at(match.start('name'))}  field {name}" + named(name, literals))
        for match in parsed[source.path]:
            name, mods = match["name"], match["mods"].split()
            if "private" in mods:
                if counts[name] == 1:
                    if match["ann"].strip() or name in SERIALIZATION:
                        excluded["private methods that an annotation or serialization may call"] += 1
                    else:
                        private.append(f"{source.at(match.start('name'))}  method {name}()" + named(name, literals))
                continue
            if main_words[name] + test_words[name] > declared[name]:
                if main_words[name] <= declared_main[name] and not match["ann"].strip():
                    excluded["methods called only from tests"] += 1
                continue
            if name == "main" or re.match(r"(?:get|set|is)[A-Z]", name):
                excluded["getters, setters and main methods without a caller"] += 1
            elif match["ann"].strip():
                excluded["annotated methods without a caller (overrides, endpoints, beans, listeners)"] += 1
            else:
                context = []
                if head.strip():
                    context.append("type has @" + ", @".join(annotation_names(head)))
                parent = re.search(r"\b(?:extends|implements)\b.*", top["rest"], re.S) if top else None
                if parent:
                    context.append(squeeze(parent.group(0), 90))
                visible = next((m for m in mods if m in ("public", "protected")), "no modifier")
                row = f"{source.at(match.start('name'))}  {visible} method {name}()" + \
                    (f"  [{'; '.join(context)}]" if context else "")
                (by_name if name in literals else methods).append(row + named(name, literals))
        if not top or source.path.endswith(("package-info.java", "module-info.java")):
            continue
        name = top["name"]
        outside_main = main_words[name] - counts[name]
        if outside_main > 0:
            continue
        full = f"{source.package}.{name}"
        if test_words[name]:
            excluded["types used only from tests"] += 1
        elif full in dotted or source.package in dotted:
            key = full if full in dotted else source.package
            excluded["types that a configuration file or string registers"] += 1
            registered.append(f"{source.at(top.start('name'))}  {name}: {key} is named in {dotted[key]}"
                              + (f"; has @{', @'.join(annotation_names(head))}" if head.strip() else ""))
        elif head.strip():
            excluded["types with an annotation, probably managed by a framework"] += 1
        elif re.search(r"\bvoid\s+main\s*\(", source.code):
            excluded["getters, setters and main methods without a caller"] += 1
        else:
            types.append(f"{source.at(top.start('name'))}  {top['kind']} {name} {squeeze(top['rest'], 90)}".rstrip()
                         + named(name, literals) + documented(name, docs))

    print(f"Java files: {len(java)} ({len(main)} main, {len(java) - len(main)} test); other JVM sources: {len(others)}; "
          f"configuration files searched: {len(configs)}")
    show("Imports not used in the file", imports, limit)
    show("Imports used only in comments or Javadoc", javadoc_imports, limit)
    show("Private members never referenced in their file", private, limit)
    show("Methods whose name nothing in the repository uses", methods, limit)
    show("Methods without a caller, but a string or configuration file contains the word", by_name, limit)
    show("Types nothing refers to", types, limit)
    show("NOT DEAD, do not report: types that only configuration or a string registers", registered, min(limit, 15))
    print("\n== Left out of the lists above")
    for reason, count in sorted(excluded.items()):
        print(f"  {count} {reason}")


def named(name, literals):
    return f"  (word appears in {literals[name]})" if name in literals else ""


def documented(name, docs):
    """Users may load a class by the name they read in the documentation."""
    pattern = re.compile(r"\b" + re.escape(name) + r"\b")
    for path, text in docs.items():
        found = pattern.search(text)
        if found:
            return f"  (documented in {path}:{text.count(chr(10), 0, found.start()) + 1})"
    return ""


# ---------------------------------------------------------------- logging

def blocks(source):
    """(start, end, header) for every { } block, in order of start."""
    result, stack, last = [], [], 0
    for match in re.finditer(r"[{};]", source.code):
        char = match.group(0)
        if char == "{":
            stack.append((match.start(), last))
        elif char == "}" and stack:
            start, header = stack.pop()
            result.append((start, match.end(), squeeze(without_comments(source, header, start), 400)))
        if char != ";" or not in_parens(source.code, last, match.start()):
            last = match.end()
    return sorted(result)


def without_comments(source, start, end):
    """The raw text, strings included, with comments blanked."""
    return MASK.sub(lambda m: m.group(0) if m.group(0)[0] in "\"'" else " ", source.raw[start:end])


def in_parens(code, start, end):
    part = code[start:end]
    return part.count("(") > part.count(")")


GUARD = re.compile(r"^(?:\}?\s*(?:else\s+)?if|else|for|while|do|switch|case|default|catch|try|finally)\b")


def logging(root, limit):
    files = [n for n in list_files(root) if n.endswith(".java") and not is_test(n)]
    silent, dropped, glued, calls = [], [], [], []
    levels, rethrown = collections.Counter(), 0
    total_catches = with_logger = 0
    for name in files:
        text = read(root, name)
        if text is None:
            continue
        source = Source(name, text)
        found_calls = list(LOG_CALL.finditer(source.code))
        found_catches = list(CATCH.finditer(source.code))
        if not found_calls and not found_catches:
            continue
        with_logger += bool(found_calls)
        nested = blocks(source)

        def context(offset):
            """(enclosing method, conditions around the line, innermost first)"""
            method, guards = "", []
            for start, end, header in reversed(nested):
                if start < offset < end:
                    if GUARD.match(header):
                        guards.append(header)
                    elif "(" in header and "->" not in header and "new " not in header:
                        method = header
                        break
            found = re.search(r"(\w+)\s*\(", re.sub(r"@[\w.]+(?:\((?:[^()]|\([^()]*\))*\))?", "", method))
            return (found.group(1) + "()" if found else "?"), guards

        catches = []
        for match in found_catches:
            total_catches += 1
            end = source.close(match.end())
            catches.append((match.end(), end, match["var"], match))
            body = source.code[match.end():end - 1]
            logs = LOG_CALL.search(body)
            throws = re.search(r"\bthrow\b", body)
            uses = re.search(r"\b" + re.escape(match["var"]) + r"\b", body)
            rethrown += bool(throws and not logs)
            if not (logs or throws or uses):
                block = without_comments(source, match.end(), end - 1)
                silent.append(f"{source.at(match.start())}  in {context(match.start())[0]}: "
                              f"catch ({squeeze(match['type'])} {match['var']}) {{ {squeeze(block, 160)} }}")
        for match in found_calls:
            level = match["level"].lower()
            levels[level] += 1
            end = source.close(match.end(), "()")
            arguments = source.code[match.end():end - 1]
            shown = squeeze(source.raw[match.start():end])
            inside = [c for c in catches if c[0] <= match.start() < c[1]]
            variables = [c[2] for c in inside]
            if inside and not any(re.search(r"\b" + re.escape(v) + r"\b", arguments) for v in variables):
                rest = source.code[inside[-1][0]:inside[-1][1] - 1]
                note = " (the block throws)" if re.search(r"\bthrow\b", rest) else ""
                dropped.append(f"{source.at(match.start())}  exception variable is `{variables[-1]}`{note}: {shown}")
            if re.search(r'"\s*\+|\+\s*"|\bString\s*\.\s*format\s*\(|"\s*\.\s*formatted\s*\(', arguments):
                glued.append(f"{source.at(match.start())}  {shown}")
            method, guards = context(match.start())
            scope = f"exception `{variables[-1]}` in scope" if inside else "no exception in scope"
            calls.append((level, f"{source.at(match.start())}  in {method}; {scope}\n      {shown}"
                          + "".join(f"\n      inside: {squeeze(g, 160)}" for g in guards)))

    print(f"Java files without tests: {len(files)}; files with log calls: {with_logger}; "
          f"log calls: {sum(levels.values())} ({', '.join(f'{k} {v}' for k, v in levels.most_common()) or 'none'}); "
          f"catch blocks: {total_catches}; {rethrown} throw without logging")
    show("Catch blocks that neither log, throw nor use the exception", silent, limit)
    show("Log calls in a catch block that leave the exception out", dropped, limit)
    show("Log messages built with + or String.format", glued, limit)
    for wanted in (("error", "fatal", "severe"), ("warn", "warning"), ("info",), ("debug", "trace")):
        show("All log calls at " + "/".join(wanted), [row for level, row in calls if level in wanted], limit)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("what", choices=("unused", "logging"))
    parser.add_argument("root", nargs="?", default=".")
    parser.add_argument("--limit", type=int, default=60, help="lines per list (default 60)")
    args = parser.parse_args()
    if not os.path.isdir(args.root):
        sys.exit(f"not a directory: {args.root}")
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    (unused if args.what == "unused" else logging)(args.root, args.limit)


if __name__ == "__main__":
    main()
