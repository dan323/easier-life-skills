"""Tests for java_facts.py: python3 -m unittest discover -s plugins/code-audit/scripts"""
import contextlib
import io
import os
import tempfile
import unittest

import java_facts


class JavaFacts(unittest.TestCase):
    def facts(self, what, files):
        with tempfile.TemporaryDirectory() as root:
            for name, text in files.items():
                path = os.path.join(root, name)
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, "w", encoding="utf-8") as handle:
                    handle.write(text)
            out = io.StringIO()
            java_facts.SKIPPED.clear()
            with contextlib.redirect_stdout(out):
                getattr(java_facts, what)(root, 60)
        lists, title = {}, ""
        for line in out.getvalue().splitlines():
            if line.startswith("== "):
                title = line[3:].rsplit(":", 1)[0]
                lists[title] = ""
            elif title:
                lists[title] += line + "\n"
        return lists

    def test_imports(self):
        lists = self.facts("unused", {"src/main/java/a/A.java": """package a;
import java.util.List;
import java.util.Map;
import java.util.Set;
import static org.mockito.Mockito.*;
import org.mockito.Mockito;
/** See {@link Map}. */
class A { List<String> x() { return null; } } // used Set before
"""})
        unused = lists["Imports not used in the file"]
        self.assertIn("A.java:4  java.util.Set", unused)
        self.assertIn("A.java:6  org.mockito.Mockito", unused)
        self.assertNotIn("List", unused)
        self.assertIn("java.util.Map", lists["Imports used only by Javadoc references"])

    def test_private_members(self):
        lists = self.facts("unused", {"src/main/java/a/A.java": """package a;
class A {
    private static final long serialVersionUID = 1L;
    private int dead; // dead
    private int alive;
    @PostConstruct
    private void init() { }
    private void unusedHelper() { String s = "unusedHelper"; }
    private int helper() { return alive; }
    int run() { return helper(); }
}
""", "src/main/java/a/B.java": "package a;\n@Data\nclass B {\n    private int read;\n}\n"})
        self.assertIn("2 private fields that an annotation", lists["Left out of the lists above"])
        private = lists["Private members never referenced in their file"]
        self.assertIn("A.java:4  field dead", private)
        self.assertIn("method unusedHelper()", private)
        for name in ("alive", " helper", "init", "serialVersionUID", "read"):
            self.assertNotIn(name, private)

    def test_methods_and_records(self):
        lists = self.facts("unused", {
            "src/main/java/a/A.java": """package a;
public class A {
    public void called() { }
    public void dead() { }
    public void byConfig() { }
    public void testOnly() { }
    @Override public void overriding() { }
    public record Pair(int x) { }
}
""",
            "src/main/kotlin/a/K.kt": "fun k(a: A) = a.called()\n",
            "src/test/java/a/ATest.java": "package a;\nclass ATest { void t(A a) { a.testOnly(); } }\n",
            "src/main/resources/beans.xml": '<bean init-method="byConfig"/>\n'})
        dead = lists["Methods whose name nothing in the repository uses"]
        self.assertIn("A.java:4  public method dead()", dead)
        for name in ("called", "testOnly", "overriding", "Pair", "byConfig"):
            self.assertNotIn(name, dead)
        by_name = lists["Methods without a caller, but a string or configuration file contains the word"]
        self.assertIn("byConfig()  (word appears in src/main/resources/beans.xml:1)", by_name)

    def test_types_registered_by_configuration(self):
        lists = self.facts("unused", {
            "src/main/java/a/handlers/DateHandler.java": "package a.handlers;\npublic class DateHandler extends Base { }\n",
            "src/main/java/a/Loose.java": "package a;\npublic class Loose { }\n",
            "src/main/java/a/Plugin.java": "package a;\npublic class Plugin { }\n",
            "docs/setup.md": "# Setup\nSet `matcher` to `Plugin`.\n",
            "src/main/java/a/Provider.java": "package a;\npublic class Provider { }\n",
            "src/main/java/a/Managed.java": "package a;\n@Component\npublic class Managed { }\n",
            "src/main/resources/application.properties": "x=1\nmybatis.type-handlers-package=a.handlers\n",
            "src/main/resources/META-INF/services/a.Spi": "a.Provider\n"})
        types = lists["Types nothing refers to"].strip().splitlines()
        self.assertEqual(["src/main/java/a/Loose.java:2  class Loose",
                          "src/main/java/a/Plugin.java:2  class Plugin  (documented in docs/setup.md:2)"],
                         [t.strip() for t in types])
        registered = lists["NOT DEAD, do not report: types that only configuration or a string registers"]
        self.assertIn("DateHandler: a.handlers is named in src/main/resources/application.properties:2", registered)
        self.assertIn("Provider", registered)

    def test_catch_blocks(self):
        lists = self.facts("logging", {"src/main/java/a/A.java": """package a;
class A {
    boolean silent() {
        try { return go(); } catch (IOException e) { /* } */ return false; }
    }
    void dropped() {
        try { go(); } catch (IOException | Error e) { LOG.warn("Failed {}", id); }
    }
    void fine() {
        try { go(); } catch (IOException e) { LOG.warn("Failed", e); }
        try { go(); } catch (IOException e) { throw new X(e); }
    }
}
"""})
        silent = lists["Catch blocks that neither log, throw nor use the exception"]
        self.assertIn("A.java:4  in silent(): catch (IOException e) { return false; }", silent)
        self.assertEqual(1, len(silent.strip().splitlines()))
        left_out = lists["Log calls in a catch block that leave the exception out"]
        self.assertIn("A.java:7  exception variable is `e`", left_out)
        self.assertEqual(1, len(left_out.strip().splitlines()))

    def test_scope_guards_and_building(self):
        lists = self.facts("logging", {"src/main/java/a/A.java": """package a;
class A {
    /** Docs (with parentheses). */
    @Named("x(1)")
    void start(String id) {
        // if (commented)
        if (System.getenv("SOCKET") != null) {
            for (String s : ids) { log.info("Got " + s); }
            log.warn("No resources; {}", id);
        }
    }
}
"""})
        warn = lists["All log calls at warn/warning"]
        self.assertIn('in start(); no enclosing catch block', warn)
        self.assertIn('inside: if (System.getenv("SOCKET") != null)', warn)
        self.assertIn("inside: for (String s : ids)", lists["All log calls at info"])
        glued = lists["Log messages built with + or String.format"]
        self.assertIn("A.java:8", glued)
        self.assertNotIn("A.java:9", glued)

    def test_annotations_between_modifiers_and_type(self):
        dead = self.facts("unused", {"src/main/java/a/A.java": """package a;
class A {
    public @Nullable String dead() { return null; }
    @Deprecated
    public String old() { return null; }
    public @Override String overriding() { return null; }
    void run() { 处理(); }
    void 处理() { }
}
"""})["Methods whose name nothing in the repository uses"]
        self.assertIn("dead()", dead)
        self.assertIn("old()", dead)
        self.assertNotIn("overriding", dead)
        self.assertNotIn("处理", dead)

    def test_package_mentions(self):
        lists = self.facts("unused", {
            "src/main/java/com/acme/Unused.java": "package com.acme;\nclass Unused { Unused() { } }\n",
            "src/main/java/handlers/DateHandler.java": "\ufeffpackage handlers;\nclass DateHandler { }\n",
            "src/main/java/com/acme/rest/Users.java": "package com.acme.rest;\nclass Users { }\n",
            "src/main/java/com/acme/jobs/Nightly.java": "package com.acme.jobs;\nclass Nightly { }\n",
            "src/main/java/com/acme/Main.java": """package com.acme;
class Helper { }
public class Main {
    Helper helper = new Helper();
    public static void main(String[] args) {
        LOG.info("Not scanning com.acme");
        app.packages(
            "com.acme.other",
            "com.acme.rest");
    }
}
""",
            "application.yml": "logging:\n  level:\n    com.acme: INFO\nscan-packages:\n  - com.acme.jobs\n",
            "mybatis.properties": "mybatis.type-handlers-package=handlers\n"})
        types = lists["Types nothing refers to"]
        self.assertIn("class Unused  (its package is mentioned in", types)
        self.assertEqual(1, len(types.strip().splitlines()))
        registered = lists["NOT DEAD, do not report: types that only configuration or a string registers"]
        for name in ("DateHandler", "Users", "Nightly"):
            self.assertIn(name, registered)

    def test_large_files_are_named(self):
        size, java_facts.MAX_BYTES = java_facts.MAX_BYTES, 100
        try:
            lists = self.facts("unused", {"src/main/java/a/Big.java": "package a;\n" + "// x\n" * 50})
        finally:
            java_facts.MAX_BYTES = size
        self.assertIn("Big.java", lists["WARNING"])

    def test_nested_catches_parameters_and_single_statements(self):
        lists = self.facts("logging", {"src/main/java/a/A.java": """package a;
class A {
    void nested() {
        try { go(); } catch (IOException outer) {
            try { close(); } catch (IOException inner) { LOG.warn("Cleanup failed", outer); }
        }
    }
    void failed(String id, Throwable cause) { LOG.warn("Failure"); }
    void single() {
        if (System.getenv("SOCKET") != null)
            LOG.info("Missing resource");
        switch (x) { case 1 -> go(); default -> LOG.debug("Unknown"); }
    }
}
"""})
        self.assertIn("exception variable is `inner`", lists["Log calls in a catch block that leave the exception out"])
        self.assertIn("no enclosing catch block; exception parameter `cause`", lists["All log calls at warn/warning"])
        self.assertIn('inside: if (System.getenv("SOCKET") != null)', lists["All log calls at info"])
        self.assertIn("inside: default ->", lists["All log calls at debug/trace"])


if __name__ == "__main__":
    unittest.main()
