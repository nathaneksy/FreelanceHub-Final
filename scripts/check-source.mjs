import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
const failures = [];
function inspect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      inspect(path);
      continue;
    }
    const text = readFileSync(path, "utf8");
    if (/^(?:<{7}|={7}|>{7})/m.test(text))
      failures.push(`${path}: unresolved merge markers`);
    if (/@ts-(?:ignore|nocheck)/.test(text))
      failures.push(`${path}: suppressed type checking`);
    if (path.endsWith(".js"))
      failures.push(`${path}: application source must be TypeScript`);
    if (!/\.(ts|svelte)$/.test(path)) continue;
    const code = path.endsWith(".svelte")
      ? (text.match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "")
      : text;
    if (path.endsWith(".svelte") && code && !/<script\s+lang="ts">/.test(text))
      failures.push(`${path}: component script must use TypeScript`);
    const tree = ts.createSourceFile(
      path,
      code,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    );
    function visit(node) {
      if (node.kind === ts.SyntaxKind.AnyKeyword)
        failures.push(`${path}: explicit any type`);
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
}
inspect("src");
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else
  console.log(
    "PASS: TypeScript source, no explicit any types, no type-check suppression or merge markers.",
  );
