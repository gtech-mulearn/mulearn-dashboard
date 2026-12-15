/**
 * Fail on a backend call made without a session that isn't in the list (issue 0033).
 *
 *   bun scripts/check-public-calls.ts            check
 *   bun scripts/check-public-calls.ts --update   remove listed endpoints that are no longer called
 *
 * Scans every file under src/ and config/ the build compiles (.ts, .tsx, .js, .jsx and their .m and
 * .c forms; tsconfig.json has allowJs), the files that make the clients included, except tests
 * (*.test.*, *.spec.*). Imports resolve through `@/`, `config/` and relative paths, an ESM `.js`
 * also to its `.ts` or `.tsx`. It finds each call of publicApiClient or publicServerClient
 * .get/post/put/patch/delete, and of a local const bound to one
 * (`const client = authenticated ? apiClient : publicApiClient`), and works out the call's
 * endpoint path from its first argument:
 *   - string and template literals, `+`, local consts, and the parameters around the call; the
 *     nearest declaration of a name wins, and a let, a var, a loop or catch variable, a destructured
 *     name or a parameter that is assigned can't be followed;
 *   - in a function called from the call (a helper), each parameter takes the argument the caller
 *     passed, worked out where the call is, or its default when none is passed; a spread or a rest
 *     parameter can't be followed. An argument that is itself only a parameter keeps the helper's
 *     own `{name}`, so an endpoint has one name for it whoever calls;
 *   - `endpoints.*` and a feature's own path objects, following imports, default and namespace
 *     imports, and re-exports (own and named exports before `export *`, which never passes on a
 *     default), with the functions in them called the same way. The last property with a key
 *     counts; it can't be followed when a spread or a computed key comes after it, or when some
 *     file changes the object: `x.a = …`, `Object.assign(x, …)` and the like, through any name that
 *     reaches it (a const, an import, a namespace, a re-export, a let or var that holds it, `this` in
 *     its own methods). `Object.freeze(…)` around it changes nothing;
 *   - a conditional on the same condition as the client's takes the client's public branch. The
 *     same condition is the same text, with no call or assignment in it, and each name in it the
 *     same declaration, one that can't change: a const, an enum, a namespace import, an import of
 *     a const or of a function never assigned, a parameter never assigned (followed to the
 *     argument passed for it), the global `undefined`. A property read can change. Any other
 *     conditional gives both paths.
 * The query string is dropped. A parameter stays in the path as `{name}`, at its end too
 * (`badges/${muid}`). A part it can't work out ({*}) is reported unless it is in the query string:
 * a query-string builder whose every return is "" or starts with "?" counts as one, and so does
 * everything after a `+` whose left side always has a "?". A `{name}` that may stand for any path,
 * not one id, is reported: a name with a word such as path, url, endpoint, route or segment in it
 * (`subPath`, `endpoint_url`), or one right after the version (`/api/v1/{x}`). More than 256 paths
 * from one call is reported as one it can't work out.
 *
 * A client is reached only by its name. Reported: a client's file imported as a namespace and used
 * other than as `ns.client` or `ns["client"]`, exported again (`export * from`), or imported at run
 * time (`import()`, `require`, also with a built path that could name the file). In the files that
 * make the clients, a client made that isn't publicApiClient, publicServerClient, apiClient or
 * serverApiClient, or the function that makes them exported, is reported: the script wouldn't
 * check it.
 *
 * Not seen: a fetch() made without a client (list it by hand as "raw fetch"), and a path object
 * changed by a function it is passed to.
 *
 * The list has one line per endpoint and feature: `<endpoint path> | <feature> | <why it needs no
 * session>`. Lines whose reason starts with "signed-out apiClient" (apiClient calls made while the
 * visitor is signed out) or "raw fetch" (a fetch() without a token, as for renewing the session)
 * are added by hand: the script doesn't check them.
 *
 * Exits 1 on a call that isn't listed, a listed endpoint no longer called, a call whose endpoint it
 * can't work out, any other use of a client (stored, passed on, exported again, destructured), a
 * line without a reason, or an unsorted list. --update never adds a line: a new endpoint needs its
 * reason written by hand.
 * Rules: docs/architecture/github-issues/README.md#rules-for-the-check-scripts.
 */
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { isAbsolute, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

export const LIST = "scripts/allowlists/public-calls.txt";

/** The reason that marks a hand-added apiClient call made while signed out. */
export const SIGNED_OUT = "signed-out apiClient";

/** The reason that marks a hand-added fetch() made without a token. */
export const RAW_FETCH = "raw fetch";

/** Whether a line is added by hand and not checked against the code. */
function byHand(reason: string): boolean {
  return reason.startsWith(SIGNED_OUT) || reason.startsWith(RAW_FETCH);
}

/** The clients that send no session, each with the file that makes it. */
const CLIENTS = new Map([
  ["publicApiClient", "src/api/client.ts"],
  ["publicServerClient", "src/api/server.ts"],
]);
/** The clients that send the session, each with the file that makes it. */
const SESSION_CLIENTS = new Map([
  ["apiClient", "src/api/client.ts"],
  ["serverApiClient", "src/api/server.ts"],
]);
const CLIENT_FILES = new Set(CLIENTS.values());
const METHODS = new Set(["get", "post", "put", "patch", "delete"]);
// A part that can't be worked out. No "?" in it: the query string is cut at the first "?".
const UNKNOWN = "{*}";
const MAX_DEPTH = 40;
// More paths than this from one call can't be listed; it is reported as one it can't work out.
const MAX_PATHS = 256;
// The words of a placeholder's name that say it holds a path, or part of one, not an id.
const PATH_WORDS = new Set([
  "path",
  "paths",
  "url",
  "urls",
  "uri",
  "endpoint",
  "endpoints",
  "route",
  "routes",
  "href",
  "suffix",
  "resource",
  "resources",
  "segment",
  "segments",
]);

/** A call's endpoint that can't be worked out statically. */
class Unresolved extends Error {}

interface Module {
  file: string;
  source: ts.SourceFile;
}

interface Context {
  root: string;
  modules: Map<string, Module | null>;
  /** The object literals some file may change (mutatedObjects), worked out once. */
  mutated?: Set<ts.Node>;
  /** Set while mutatedObjects works them out: every object is followed then. */
  collecting?: boolean;
}

/** A call's argument, bound to the parameter it fills: worked out where the call is. */
interface Argument {
  node: ts.Expression;
  scope: Scope;
}

/** Where an expression is evaluated: its module, and the arguments of the calls followed to it. */
interface Scope {
  module: Module;
  /** Each parameter of a function followed from a call, with the argument the call gave it. */
  args: Map<ts.ParameterDeclaration, Argument>;
  /** The client's condition, and whether its true branch is the public client. */
  pick?: { condition: ts.Expression; whenTrue: boolean };
}

export interface Finding {
  /** `<endpoint path> | <feature>` */
  key: string;
  /** `file:line` of the call. */
  at: string;
}

export interface Scan {
  found: Finding[];
  /** Calls or uses the script can't check: each fails it. */
  problems: string[];
}

// Every file the build compiles (tsconfig.json has allowJs), and the tests it leaves out.
const SOURCE = /\.[cm]?[jt]sx?$/;
const TEST = /\.(test|spec)\.[cm]?[jt]sx?$/;

function scriptKind(file: string): ts.ScriptKind {
  if (file.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (/\.[cm]?ts$/.test(file)) return ts.ScriptKind.TS;
  return ts.ScriptKind.JSX;
}

function sourceFiles(dir: string, root: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== "node_modules") sourceFiles(full, root, out);
    } else if (SOURCE.test(name) && !TEST.test(name)) {
      out.push(
        posix.normalize(full.slice(root.length + 1).replace(/\\/g, "/")),
      );
    }
  }
  return out;
}

/** Every source file of the app: src/, and config/, which tsconfig.json maps as config/*. */
function projectFiles(root: string): string[] {
  return ["src", "config"].flatMap((dir) =>
    existsSync(join(root, dir)) ? sourceFiles(join(root, dir), root) : [],
  );
}

function featureOf(file: string): string {
  const feature = /^src\/features\/([^/]+)\//.exec(file);
  if (feature) return feature[1];
  const [top, next] = file.split("/");
  return top === "src" ? (next ?? file) : top;
}

function load(ctx: Context, file: string): Module | null {
  if (ctx.modules.has(file)) return ctx.modules.get(file) ?? null;
  const path = join(ctx.root, file);
  const module = existsSync(path)
    ? {
        file,
        source: ts.createSourceFile(
          file,
          readFileSync(path, "utf8"),
          ts.ScriptTarget.Latest,
          true,
          scriptKind(file),
        ),
      }
    : null;
  ctx.modules.set(file, module);
  return module;
}

/** The project path an import specifier starts from, or null for a package. */
function importBase(importer: string, spec: string): string | null {
  if (spec.startsWith("@/")) return `src/${spec.slice(2)}`;
  if (spec.startsWith("config/")) return spec;
  if (spec.startsWith(".")) {
    return posix.normalize(posix.join(posix.dirname(importer), spec));
  }
  return null;
}

/** The project file an import specifier names, or null for a package. */
function resolveImport(
  ctx: Context,
  importer: string,
  spec: string,
): Module | null {
  const base = importBase(importer, spec);
  if (base === null) return null;
  const extensions = [
    ".ts",
    ".tsx",
    ".mts",
    ".cts",
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
  ];
  for (const candidate of [
    // As TypeScript reads it: an ESM-style "./x.js" names x.ts or x.tsx before x.js.
    ...(/\.[cm]?js$/.test(base) ? [base.replace(/js$/, "ts")] : []),
    ...(/\.jsx?$/.test(base) ? [base.replace(/jsx?$/, "tsx")] : []),
    base,
    ...extensions.map((ext) => `${base}${ext}`),
    ...extensions.map((ext) => `${base}/index${ext}`),
  ]) {
    const path = join(ctx.root, candidate);
    if (existsSync(path) && statSync(path).isFile())
      return load(ctx, candidate);
  }
  return null;
}

function unwrap(node: ts.Expression): ts.Expression {
  let e = node;
  while (
    ts.isParenthesizedExpression(e) ||
    ts.isAsExpression(e) ||
    ts.isNonNullExpression(e) ||
    ts.isSatisfiesExpression(e) ||
    ts.isTypeAssertionExpression(e)
  ) {
    e = e.expression;
  }
  return e;
}

function constInitializer(
  statement: ts.Statement,
  name: string,
): ts.Expression | undefined {
  if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) {
    return statement as unknown as ts.Expression;
  }
  if (!ts.isVariableStatement(statement)) return undefined;
  if (!(statement.declarationList.flags & ts.NodeFlags.Const)) return undefined;
  for (const d of statement.declarationList.declarations) {
    if (ts.isIdentifier(d.name) && d.name.text === name) return d.initializer;
  }
  return undefined;
}

type Binding =
  | { kind: "value"; node: ts.Expression; module: Module }
  | { kind: "param"; name: string; arg?: Argument }
  | { kind: "namespace"; module: Module };

function isExported(node: ts.Declaration): boolean {
  return Boolean(ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Export);
}

function isDefault(node: ts.Declaration): boolean {
  return Boolean(ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Default);
}

/**
 * What a statement exports as `name` itself: a const's value or a function, "other" for any other
 * export of it (let, var, class, enum, a destructured const), or null when it exports no such name.
 */
function localExport(
  statement: ts.Statement,
  name: string,
): ts.Expression | "other" | null {
  if (ts.isVariableStatement(statement)) {
    const list = statement.declarationList;
    for (const d of list.declarations) {
      if (!isExported(d) || !bindsName(d.name, name)) continue;
      return list.flags & ts.NodeFlags.Const &&
        ts.isIdentifier(d.name) &&
        d.initializer
        ? d.initializer
        : "other";
    }
    return null;
  }
  if (ts.isExportAssignment(statement)) {
    return !statement.isExportEquals && name === "default"
      ? statement.expression
      : null;
  }
  if (
    ts.isFunctionDeclaration(statement) ||
    ts.isClassDeclaration(statement) ||
    ts.isEnumDeclaration(statement)
  ) {
    if (!isExported(statement)) return null;
    const exportedAs = isDefault(statement) ? "default" : statement.name?.text;
    if (exportedAs !== name) return null;
    return ts.isFunctionDeclaration(statement)
      ? (statement as unknown as ts.Expression)
      : "other";
  }
  return null;
}

/**
 * A name exported by a module, following re-exports. Not kept between calls: an answer cut short
 * by MAX_DEPTH would then stand for a shallower call too.
 */
function exported(
  ctx: Context,
  module: Module,
  name: string,
  depth: number,
): Binding | null {
  return findExport(ctx, module, name, depth, new Set());
}

/**
 * The export a name has: its own or a named re-export first, as they hide one `export *` gives,
 * then each module `export *` reaches, every module once (`seen`), so a cycle of them ends.
 */
function findExport(
  ctx: Context,
  module: Module,
  name: string,
  depth: number,
  seen: Set<string>,
): Binding | null {
  if (depth > MAX_DEPTH || seen.has(module.file)) return null;
  seen.add(module.file);
  const stars: Module[] = [];
  for (const statement of module.source.statements) {
    const local = localExport(statement, name);
    if (local === "other") return null;
    if (local) return { kind: "value", node: local, module };
    if (!ts.isExportDeclaration(statement) || statement.isTypeOnly) continue;
    const from =
      statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)
        ? resolveImport(ctx, module.file, statement.moduleSpecifier.text)
        : null;
    const clause = statement.exportClause;
    if (!clause) {
      // export * from "...", read after every export of the module's own.
      if (from) stars.push(from);
      continue;
    }
    if (ts.isNamespaceExport(clause)) {
      if (clause.name.text !== name) continue;
      return from ? { kind: "namespace", module: from } : null;
    }
    for (const spec of clause.elements) {
      if (spec.name.text !== name || spec.isTypeOnly) continue;
      const local = (spec.propertyName ?? spec.name).text;
      if (from) return exported(ctx, from, local, depth + 1);
      return moduleBinding(ctx, module, local, depth + 1);
    }
  }
  // `export *` never passes on a default export.
  if (name === "default") return null;
  for (const from of stars) {
    const found = findExport(ctx, from, name, depth + 1, seen);
    if (found) return found;
  }
  return null;
}

/** A name bound at a module's top level: a const, or an import. */
function moduleBinding(
  ctx: Context,
  module: Module,
  name: string,
  depth: number,
): Binding | null {
  if (depth > MAX_DEPTH) return null;
  for (const statement of module.source.statements) {
    const init = constInitializer(statement, name);
    if (init) return { kind: "value", node: init, module };
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      continue;
    }
    const clause = statement.importClause;
    if (!clause || clause.isTypeOnly) continue;
    const spec = statement.moduleSpecifier.text;
    const from = () => resolveImport(ctx, module.file, spec);
    if (clause.name?.text === name) {
      const target = from();
      return target ? exported(ctx, target, "default", depth + 1) : null;
    }
    const bindings = clause.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) {
      if (bindings.name.text !== name) continue;
      const target = from();
      return target ? { kind: "namespace", module: target } : null;
    }
    for (const element of bindings?.elements ?? []) {
      if (element.name.text !== name) continue;
      const target = from();
      return target
        ? exported(
            ctx,
            target,
            (element.propertyName ?? element.name).text,
            depth + 1,
          )
        : null;
    }
  }
  return null;
}

function isFunctionLike(node: ts.Node): node is ts.FunctionLikeDeclaration {
  return (
    ts.isArrowFunction(node) ||
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isConstructorDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node)
  );
}

/** Whether a node is where a `var` in it is hoisted to: a function, a file, a class static block. */
function hoistScope(
  node: ts.Node,
): node is
  | ts.FunctionLikeDeclaration
  | ts.SourceFile
  | ts.ClassStaticBlockDeclaration {
  return (
    isFunctionLike(node) ||
    ts.isSourceFile(node) ||
    ts.isClassStaticBlockDeclaration(node)
  );
}

/** Every node under `node` in its own function: nested functions and classes are skipped. */
function walkOwn(node: ts.Node, visit: (n: ts.Node) => void): void {
  ts.forEachChild(node, (child) => {
    visit(child);
    if (!isFunctionLike(child) && !ts.isClassLike(child)) walkOwn(child, visit);
  });
}

/** A `var` that binds `name` anywhere in a function's body or a file's top level, which it hoists. */
function hoistedVar(
  scope:
    | ts.FunctionLikeDeclaration
    | ts.SourceFile
    | ts.ClassStaticBlockDeclaration,
  name: string,
): ts.VariableDeclaration | null {
  const body = ts.isSourceFile(scope) ? scope : scope.body;
  if (!body) return null;
  let found: ts.VariableDeclaration | null = null;
  walkOwn(body, (n) => {
    if (
      !found &&
      ts.isVariableDeclarationList(n) &&
      !(n.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const))
    ) {
      found = n.declarations.find((d) => bindsName(d.name, name)) ?? null;
    }
  });
  return found;
}

/** The statements a node holds as one scope: a block, a file, or every clause of a switch. */
function scopeStatements(node: ts.Node): readonly ts.Statement[] | null {
  if (ts.isBlock(node) || ts.isSourceFile(node) || ts.isModuleBlock(node)) {
    return node.statements;
  }
  if (ts.isCaseBlock(node))
    return node.clauses.flatMap((c) => [...c.statements]);
  return null;
}

/** The node a statement declares `name` with, if it does. */
function declaredIn(statement: ts.Statement, name: string): ts.Node | null {
  if (ts.isVariableStatement(statement)) {
    return (
      statement.declarationList.declarations.find((d) =>
        bindsName(d.name, name),
      ) ?? null
    );
  }
  if (
    (ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement) ||
      ts.isEnumDeclaration(statement)) &&
    statement.name?.text === name
  ) {
    return statement;
  }
  if (ts.isImportDeclaration(statement) && statement.importClause) {
    const clause = statement.importClause;
    if (clause.name?.text === name) return clause;
    const bindings = clause.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) {
      return bindings.name.text === name ? bindings : null;
    }
    return bindings?.elements.find((s) => s.name.text === name) ?? null;
  }
  return null;
}

/** The node that declares `name` where `at` stands, or null for a global. */
function declarationOf(at: ts.Node, name: string): ts.Node | null {
  for (let node = at.parent; node; node = node.parent) {
    for (const statement of scopeStatements(node) ?? []) {
      const found = declaredIn(statement, name);
      if (found) return found;
    }
    if (
      (ts.isForStatement(node) ||
        ts.isForOfStatement(node) ||
        ts.isForInStatement(node)) &&
      node.initializer &&
      ts.isVariableDeclarationList(node.initializer)
    ) {
      const found = node.initializer.declarations.find((d) =>
        bindsName(d.name, name),
      );
      if (found) return found;
    }
    if (
      ts.isCatchClause(node) &&
      node.variableDeclaration &&
      bindsName(node.variableDeclaration.name, name)
    ) {
      return node.variableDeclaration;
    }
    if (hoistScope(node)) {
      const hoisted = hoistedVar(node, name);
      if (hoisted) return hoisted;
    }
    if (isFunctionLike(node)) {
      const param = node.parameters.find((p) => bindsName(p.name, name));
      if (param) return param;
      if (ts.isFunctionExpression(node) && node.name?.text === name)
        return node;
    }
  }
  return null;
}

/** The identifiers an expression reads, in order (not the names after a dot). */
function readNames(e: ts.Node, out: ts.Identifier[] = []): ts.Identifier[] {
  if (ts.isIdentifier(e)) out.push(e);
  else if (ts.isPropertyAccessExpression(e)) readNames(e.expression, out);
  else ts.forEachChild(e, (child) => void readNames(child, out));
  return out;
}

/** Whether an expression gives the same value each time it is read: no calls, no assignments. */
function stable(e: ts.Expression): boolean {
  if (
    ts.isParenthesizedExpression(e) ||
    ts.isNonNullExpression(e) ||
    ts.isTypeOfExpression(e)
  ) {
    return stable(e.expression);
  }
  if (
    ts.isIdentifier(e) ||
    ts.isLiteralExpression(e) ||
    ts.isNoSubstitutionTemplateLiteral(e) ||
    e.kind === ts.SyntaxKind.TrueKeyword ||
    e.kind === ts.SyntaxKind.FalseKeyword ||
    e.kind === ts.SyntaxKind.NullKeyword
  ) {
    return true;
  }
  if (ts.isPrefixUnaryExpression(e)) {
    return e.operator === ts.SyntaxKind.ExclamationToken && stable(e.operand);
  }
  if (ts.isBinaryExpression(e)) {
    return (
      LOGICAL.has(e.operatorToken.kind) && stable(e.left) && stable(e.right)
    );
  }
  return false;
}

const LOGICAL = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
]);

/** Whether `name` is assigned to anywhere in `fn`, nested functions included. */
function assignedIn(fn: ts.Node, name: string): boolean {
  let assigned = false;
  const visit = (n: ts.Node): void => {
    if (
      (ts.isBinaryExpression(n) &&
        n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
        n.operatorToken.kind <= ts.SyntaxKind.LastAssignment &&
        readNames(n.left).some((id) => id.text === name) &&
        !ts.isPropertyAccessExpression(n.left) &&
        !ts.isElementAccessExpression(n.left)) ||
      ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) &&
        (n.operator === ts.SyntaxKind.PlusPlusToken ||
          n.operator === ts.SyntaxKind.MinusMinusToken) &&
        ts.isIdentifier(n.operand) &&
        n.operand.text === name) ||
      ((ts.isForOfStatement(n) || ts.isForInStatement(n)) &&
        !ts.isVariableDeclarationList(n.initializer) &&
        readNames(n.initializer).some((id) => id.text === name) &&
        !ts.isPropertyAccessExpression(n.initializer) &&
        !ts.isElementAccessExpression(n.initializer))
    ) {
      assigned = true;
    }
    if (!assigned) ts.forEachChild(n, visit);
  };
  visit(fn);
  return assigned;
}

/**
 * Whether a declaration's value can't change after it is made: a const, a parameter never
 * assigned, an enum, a function or class never assigned in its file, a namespace import, or an
 * import of a const or of such a function. A global (navigator.onLine) can change; undefined can't.
 */
function fixed(
  ctx: Context,
  declaration: ts.Node | null,
  name: string,
): boolean {
  if (declaration === null) return name === "undefined";
  if (ts.isVariableDeclaration(declaration)) {
    const list = declaration.parent;
    return (
      ts.isVariableDeclarationList(list) &&
      Boolean(list.flags & ts.NodeFlags.Const)
    );
  }
  if (ts.isParameter(declaration)) {
    return !assignedIn(declaration.parent, name);
  }
  if (
    ts.isFunctionDeclaration(declaration) ||
    ts.isClassDeclaration(declaration)
  ) {
    return !assignedIn(declaration.getSourceFile(), name);
  }
  if (ts.isEnumDeclaration(declaration) || ts.isNamespaceImport(declaration)) {
    return true;
  }
  if (ts.isImportSpecifier(declaration) || ts.isImportClause(declaration)) {
    // An import is a live binding: it is fixed only when what it names is.
    const statement = ts.isImportClause(declaration)
      ? declaration.parent
      : declaration.parent.parent.parent;
    const importer = load(ctx, declaration.getSourceFile().fileName);
    const from =
      importer && ts.isStringLiteral(statement.moduleSpecifier)
        ? resolveImport(ctx, importer.file, statement.moduleSpecifier.text)
        : null;
    const imported = ts.isImportClause(declaration)
      ? "default"
      : (declaration.propertyName ?? declaration.name).text;
    const binding = from ? exported(ctx, from, imported, 0) : null;
    if (!binding) return false;
    if (binding.kind === "namespace") return true;
    if (binding.kind !== "value") return false;
    const value = binding.node as ts.Node;
    if (ts.isFunctionDeclaration(value)) {
      return !assignedIn(value.getSourceFile(), value.name?.text ?? "");
    }
    // A const's value, or an `export default` expression, which is made once.
    return true;
  }
  return false;
}

/**
 * Whether two conditions are the same value: the same text, with no call, assignment or property
 * read in it, and each name in it the same declaration, one that can't change in between.
 */
function sameCondition(
  ctx: Context,
  a: ts.Expression,
  b: ts.Expression,
): boolean {
  if (a.getSourceFile() !== b.getSourceFile() || a.getText() !== b.getText()) {
    return false;
  }
  if (!stable(a) || !stable(b)) return false;
  const left = readNames(a);
  const right = readNames(b);
  return (
    left.length === right.length &&
    left.every((id, i) => {
      const declaration = declarationOf(id, id.text);
      return (
        declaration === declarationOf(right[i], right[i].text) &&
        fixed(ctx, declaration, id.text)
      );
    })
  );
}

/** A condition that is a parameter, followed to the argument the call being followed gave it. */
function boundCondition(
  ctx: Context,
  scope: Scope,
  condition: ts.Expression,
  depth: number,
): ts.Expression {
  const e = unwrap(condition);
  if (!ts.isIdentifier(e) || depth > MAX_DEPTH) return condition;
  const binding = lookup(ctx, scope, e, e.text, depth);
  return binding?.kind === "param" && binding.arg
    ? boundCondition(ctx, binding.arg.scope, binding.arg.node, depth + 1)
    : condition;
}

/** The object literal `this` is in a method of, if it is one. */
function thisObject(node: ts.Node): ts.ObjectLiteralExpression | null {
  let fn: ts.Node | undefined = node.parent;
  while (fn && !(isFunctionLike(fn) && !ts.isArrowFunction(fn))) {
    if (ts.isClassLike(fn)) return null;
    fn = fn.parent;
  }
  if (!fn) return null;
  // A method or accessor of the literal, or a function expression one of its keys holds.
  const holder = ts.isFunctionExpression(fn) ? fn.parent : fn;
  const object =
    ts.isFunctionExpression(fn) && !ts.isPropertyAssignment(holder)
      ? null
      : holder.parent;
  return object && ts.isObjectLiteralExpression(object) ? object : null;
}

/**
 * The object literals some source file may change: through `x.a = …`, `x.a++`, `delete x.a`, or
 * `Object.assign(x, …)` (and the like), where x is followed to its literal as a read is (through
 * consts, imports, namespaces and re-exports), `this.a = …` in a method of the literal, or by being
 * held in a let or var (`let p = paths`), which can't be followed. A path read from one of them
 * isn't worked out: its value may not be what its literal says.
 */
function mutatedObjects(ctx: Context): Set<ts.Node> {
  if (ctx.mutated) return ctx.mutated;
  const objects = new Set<ts.Node>();
  ctx.mutated = objects;
  ctx.collecting = true;
  try {
    collectMutations(ctx, objects);
  } finally {
    ctx.collecting = false;
  }
  return objects;
}

function collectMutations(ctx: Context, objects: Set<ts.Node>): void {
  const add = (module: Module, owner: ts.Expression): void => {
    const e = unwrap(owner);
    if (e.kind === ts.SyntaxKind.ThisKeyword) {
      const object = thisObject(e);
      if (object) objects.add(object);
      return;
    }
    const resolved = follow(
      ctx,
      resolveNode(ctx, { module, args: new Map() }, e, 0),
      0,
    );
    if (resolved && "node" in resolved) {
      const object = unwrap(resolved.node);
      if (ts.isObjectLiteralExpression(object)) objects.add(object);
    }
  };
  // The object a write to `left` changes: x for x.a and x["a"].
  const changed = (module: Module, left: ts.Expression): void => {
    const e = unwrap(left);
    if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) {
      add(module, e.expression);
    }
  };
  const targets = (module: Module, left: ts.Node): void => {
    const e = ts.isExpression(left) ? unwrap(left) : left;
    if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) {
      changed(module, e);
    } else if (
      ts.isObjectLiteralExpression(e) ||
      ts.isArrayLiteralExpression(e) ||
      ts.isPropertyAssignment(e) ||
      ts.isSpreadElement(e) ||
      ts.isSpreadAssignment(e)
    ) {
      ts.forEachChild(e, (child) => targets(module, child));
    }
  };
  // An object held in a let or var: what it holds next can't be followed, nor its changes.
  const held = (module: Module, value: ts.Expression | undefined): void => {
    const e = value && unwrap(value);
    if (e && (ts.isIdentifier(e) || ts.isPropertyAccessExpression(e))) {
      add(module, e);
    }
  };
  for (const file of projectFiles(ctx.root)) {
    const module = load(ctx, file);
    if (!module) continue;
    const visit = (n: ts.Node): void => {
      if (
        ts.isBinaryExpression(n) &&
        n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
        n.operatorToken.kind <= ts.SyntaxKind.LastAssignment
      ) {
        targets(module, n.left);
        if (ts.isIdentifier(unwrap(n.left))) held(module, n.right);
      } else if (
        ts.isVariableDeclarationList(n) &&
        !(n.flags & ts.NodeFlags.Const)
      ) {
        for (const d of n.declarations) held(module, d.initializer);
      } else if (
        (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) &&
        (n.operator === ts.SyntaxKind.PlusPlusToken ||
          n.operator === ts.SyntaxKind.MinusMinusToken)
      ) {
        targets(module, n.operand);
      } else if (ts.isDeleteExpression(n)) {
        targets(module, n.expression);
      } else if (
        ts.isCallExpression(n) &&
        n.arguments[0] &&
        /^(Object\.(assign|defineProperty|defineProperties|setPrototypeOf)|Reflect\.(set|defineProperty|deleteProperty))$/.test(
          n.expression.getText(),
        )
      ) {
        add(module, n.arguments[0]);
      }
      ts.forEachChild(n, visit);
    };
    visit(module.source);
  }
}

/** Whether a binding (a name, or a destructuring pattern) binds `name`. */
function bindsName(binding: ts.BindingName, name: string): boolean {
  if (ts.isIdentifier(binding)) return binding.text === name;
  return binding.elements.some(
    (element) =>
      !ts.isOmittedExpression(element) && bindsName(element.name, name),
  );
}

/**
 * What a statement declares as `name`: a const's value, "other" for any other declaration of it
 * (let, var, a destructured const, a function or class), or null when it declares no such name.
 */
function declares(
  statement: ts.Statement,
  name: string,
): ts.Expression | "other" | null {
  if (ts.isVariableStatement(statement)) {
    const list = statement.declarationList;
    for (const d of list.declarations) {
      if (!bindsName(d.name, name)) continue;
      return list.flags & ts.NodeFlags.Const &&
        ts.isIdentifier(d.name) &&
        d.initializer
        ? d.initializer
        : "other";
    }
    return null;
  }
  if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) {
    // Followed when called, like a const arrow function.
    return statement as unknown as ts.Expression;
  }
  if (
    (ts.isClassDeclaration(statement) || ts.isEnumDeclaration(statement)) &&
    statement.name?.text === name
  ) {
    return "other";
  }
  return null;
}

/**
 * The const or parameter a name refers to where `at` stands, else the module's binding. The
 * nearest declaration wins: a let, a loop or catch variable or a destructured parameter that
 * shadows an outer const can't be followed (null), and neither can the outer const.
 */
function lookup(
  ctx: Context,
  scope: Scope,
  at: ts.Node,
  name: string,
  depth: number,
): Binding | null {
  for (let node = at.parent; node; node = node.parent) {
    for (const statement of scopeStatements(node) ?? []) {
      const found = declares(statement, name);
      if (found === "other") return null;
      if (found) return { kind: "value", node: found, module: scope.module };
    }
    // A var anywhere in the function (or at the file's top level) is hoisted over an outer const.
    if (hoistScope(node) && hoistedVar(node, name)) return null;
    if (
      (ts.isForStatement(node) ||
        ts.isForOfStatement(node) ||
        ts.isForInStatement(node)) &&
      node.initializer &&
      ts.isVariableDeclarationList(node.initializer) &&
      node.initializer.declarations.some((d) => bindsName(d.name, name))
    ) {
      return null;
    }
    if (
      ts.isCatchClause(node) &&
      node.variableDeclaration &&
      bindsName(node.variableDeclaration.name, name)
    ) {
      return null;
    }
    if (isFunctionLike(node)) {
      const param = node.parameters.find((p) => bindsName(p.name, name));
      if (param) {
        // A destructured parameter, or one the function assigns to, can't be followed.
        if (!ts.isIdentifier(param.name) || assignedIn(node, name)) return null;
        return { kind: "param", name, arg: scope.args.get(param) };
      }
    }
  }
  return moduleBinding(ctx, scope.module, name, depth + 1);
}

/** A property's key: its text, null for a spread, undefined for a computed key that isn't a literal. */
function propertyKey(
  property: ts.ObjectLiteralElementLike,
): string | null | undefined {
  if (ts.isSpreadAssignment(property)) return null;
  const name = property.name;
  if (
    ts.isIdentifier(name) ||
    ts.isStringLiteralLike(name) ||
    ts.isNumericLiteral(name)
  ) {
    return name.text;
  }
  if (
    ts.isComputedPropertyName(name) &&
    ts.isStringLiteralLike(name.expression)
  ) {
    return name.expression.text;
  }
  return undefined;
}

type Resolved =
  | { node: ts.Expression; scope: Scope }
  | { param: string; arg?: Argument }
  | { namespace: Module };

/** A parameter followed to the argument it was given, as far as that can be worked out. */
function follow(
  ctx: Context,
  resolved: Resolved | null,
  depth: number,
): Resolved | null {
  let current = resolved;
  for (let step = 0; current && "param" in current && current.arg; step++) {
    if (depth + step > MAX_DEPTH) return null;
    const { node, scope } = current.arg;
    current = resolveNode(ctx, scope, node, depth + step + 1);
  }
  return current;
}

/** `x` for `Object.freeze(x)`, which holds what x holds. */
function frozen(e: ts.Expression): ts.Expression | null {
  return ts.isCallExpression(e) &&
    e.arguments.length === 1 &&
    !ts.isSpreadElement(e.arguments[0]) &&
    e.expression.getText() === "Object.freeze"
    ? e.arguments[0]
    : null;
}

/** An expression resolved through names and property accesses to the node that holds its value. */
function resolveNode(
  ctx: Context,
  scope: Scope,
  node: ts.Expression,
  depth: number,
): Resolved | null {
  if (depth > MAX_DEPTH) return null;
  const e = unwrap(node);
  if (ts.isIdentifier(e)) {
    const binding = lookup(ctx, scope, e, e.text, depth);
    if (!binding) return null;
    if (binding.kind === "param") return { param: e.text, arg: binding.arg };
    if (binding.kind === "namespace") return { namespace: binding.module };
    const next: Scope =
      binding.module === scope.module
        ? scope
        : { ...scope, module: binding.module };
    return resolveNode(ctx, next, binding.node, depth + 1);
  }
  if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) {
    const key = ts.isPropertyAccessExpression(e)
      ? e.name.text
      : ts.isStringLiteralLike(e.argumentExpression) ||
          ts.isNumericLiteral(e.argumentExpression)
        ? e.argumentExpression.text
        : null;
    if (key === null) return null;
    const owner = follow(
      ctx,
      resolveNode(ctx, scope, e.expression, depth + 1),
      depth + 1,
    );
    if (!owner || "param" in owner) return null;
    if ("namespace" in owner) {
      const binding = exported(ctx, owner.namespace, key, depth + 1);
      if (!binding || binding.kind === "param") return null;
      if (binding.kind === "namespace") return { namespace: binding.module };
      return resolveNode(
        ctx,
        { ...scope, module: binding.module },
        binding.node,
        depth + 1,
      );
    }
    const object = unwrap(owner.node);
    if (!ts.isObjectLiteralExpression(object)) return null;
    // An object some file may change may not hold what its literal says.
    if (!ctx.collecting && mutatedObjects(ctx).has(object)) return null;
    // The last property with the key wins; a spread or a computed key after it may replace it.
    const properties = object.properties;
    let index = -1;
    properties.forEach((property, i) => {
      if (propertyKey(property) === key) index = i;
    });
    if (index === -1) return null;
    for (const later of properties.slice(index + 1)) {
      if (ts.isSpreadAssignment(later) || propertyKey(later) === undefined) {
        return null;
      }
    }
    const property = properties[index];
    if (ts.isPropertyAssignment(property)) {
      return resolveNode(ctx, owner.scope, property.initializer, depth + 1);
    }
    if (ts.isShorthandPropertyAssignment(property)) {
      return resolveNode(ctx, owner.scope, property.name, depth + 1);
    }
    if (ts.isMethodDeclaration(property)) {
      return {
        node: property as unknown as ts.Expression,
        scope: owner.scope,
      };
    }
    return null;
  }
  const inner = frozen(e);
  if (inner) return resolveNode(ctx, scope, inner, depth + 1);
  return { node: e, scope };
}

/** The return statements of a function body, not those of functions inside it. */
function returnsOf(body: ts.Block): ts.ReturnStatement[] {
  const out: ts.ReturnStatement[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isReturnStatement(node)) out.push(node);
    if (isFunctionLike(node) || ts.isClassLike(node)) return;
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(body, visit);
  return out;
}

function product(a: string[], b: string[]): string[] {
  return a.flatMap((x) => b.map((y) => x + y));
}

/** Paths without repeats; more than MAX_PATHS can't be listed. */
function few(paths: string[]): string[] {
  const unique = [...new Set(paths)];
  if (unique.length > MAX_PATHS) throw new Unresolved();
  return unique;
}

/** The paths `work` gives, or {*} for a part it can't work out. */
function orUnknown(work: () => string[]): string[] {
  try {
    return work();
  } catch (error) {
    if (!(error instanceof Unresolved)) throw error;
    return [UNKNOWN];
  }
}

/** Whether a path has reached its query string, which is dropped: nothing after it counts. */
function queried(path: string): boolean {
  return path.includes("?");
}

/** Every path an expression can stand for. Throws Unresolved when it can't be worked out. */
function evaluate(
  ctx: Context,
  scope: Scope,
  node: ts.Expression,
  depth: number,
): string[] {
  if (depth > MAX_DEPTH) throw new Unresolved();
  const e = unwrap(node);
  if (ts.isStringLiteralLike(e)) return [e.text];
  if (ts.isTemplateExpression(e)) {
    let out = [e.head.text];
    for (const span of e.templateSpans) {
      // A path past its "?" is in the query string: the rest of it isn't worked out.
      const open = out.filter((s) => !queried(s));
      if (open.length === 0) break;
      const parts = orUnknown(() =>
        evaluate(ctx, scope, span.expression, depth + 1),
      );
      out = few([
        ...out.filter(queried),
        ...product(open, parts).map((s) => s + span.literal.text),
      ]);
    }
    return out;
  }
  if (
    ts.isBinaryExpression(e) &&
    e.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const left = evaluate(ctx, scope, e.left, depth + 1);
    const open = left.filter((s) => !queried(s));
    if (open.length === 0) return left;
    const right = orUnknown(() => evaluate(ctx, scope, e.right, depth + 1));
    return few([...left.filter(queried), ...product(open, right)]);
  }
  if (ts.isConditionalExpression(e)) {
    // A condition that is a parameter is the argument given for it (`list(authenticated)`).
    if (
      scope.pick &&
      sameCondition(
        ctx,
        boundCondition(ctx, scope, e.condition, depth + 1),
        scope.pick.condition,
      )
    ) {
      return evaluate(
        ctx,
        scope,
        scope.pick.whenTrue ? e.whenTrue : e.whenFalse,
        depth + 1,
      );
    }
    return few([
      ...evaluate(ctx, scope, e.whenTrue, depth + 1),
      ...evaluate(ctx, scope, e.whenFalse, depth + 1),
    ]);
  }
  if (ts.isCallExpression(e)) {
    const callee = follow(
      ctx,
      resolveNode(ctx, scope, e.expression, depth + 1),
      depth + 1,
    );
    if (!callee || !("node" in callee)) throw new Unresolved();
    const fn = callee.node as ts.Node;
    if (
      !(
        ts.isArrowFunction(fn) ||
        ts.isFunctionExpression(fn) ||
        ts.isFunctionDeclaration(fn) ||
        ts.isMethodDeclaration(fn)
      )
    ) {
      throw new Unresolved();
    }
    // Each parameter is bound to the argument given for it, worked out where the call is; a
    // parameter given none takes its default, and one past a spread argument is a placeholder.
    const args = new Map(callee.scope.args);
    const inner: Scope = { ...callee.scope, args };
    const spread = e.arguments.findIndex((a) => ts.isSpreadElement(a));
    fn.parameters.forEach((parameter, i) => {
      const given = e.arguments[i];
      if (parameter.dotDotDotToken || (spread !== -1 && i >= spread)) {
        args.delete(parameter);
      } else if (given) {
        args.set(parameter, { node: given, scope });
      } else if (parameter.initializer) {
        args.set(parameter, { node: parameter.initializer, scope: inner });
      } else {
        args.delete(parameter);
      }
    });
    const body = fn.body;
    if (!body) throw new Unresolved();
    if (!ts.isBlock(body)) return evaluate(ctx, inner, body, depth + 1);
    // Every value it can return; one that can't be worked out is {*}. So a query-string builder
    // (`return qs ? `?${qs}` : ""`) gives "?{*}" and "", which end at the query string.
    const returns = returnsOf(body);
    if (returns.length === 0) throw new Unresolved();
    return few(
      returns.flatMap((r) => {
        const value = r.expression;
        if (!value) throw new Unresolved();
        return orUnknown(() => evaluate(ctx, inner, value, depth + 1));
      }),
    );
  }
  if (
    ts.isIdentifier(e) ||
    ts.isPropertyAccessExpression(e) ||
    ts.isElementAccessExpression(e)
  ) {
    const resolved = resolveNode(ctx, scope, e, depth + 1);
    if (!resolved || "namespace" in resolved) throw new Unresolved();
    if ("param" in resolved) {
      // A parameter stands for the argument given for it. A value of it that is only a
      // placeholder, or one it can't work out, is `{name}` under this parameter's name, so an
      // endpoint has one key whatever its callers call their own variables.
      const own = `{${resolved.param}}`;
      const given = resolved.arg;
      if (!given) return [own];
      try {
        return few(
          evaluate(ctx, given.scope, given.node, depth + 1).map((v) =>
            /^\{[^}]*\}$/.test(v) ? own : v,
          ),
        );
      } catch (error) {
        if (!(error instanceof Unresolved)) throw error;
        return [own];
      }
    }
    if (resolved.node === e) throw new Unresolved();
    return evaluate(ctx, resolved.scope, resolved.node, depth + 1);
  }
  throw new Unresolved();
}

/**
 * A placeholder in a path that may stand for any path, not one id: a parameter whose name says it
 * holds a path (`path`, `subUrl`, `endpoint`), or one right after the API's version (`/api/v1/{x}`).
 */
export function widePlaceholder(path: string): string | null {
  for (const match of path.matchAll(/\{([^}]*)\}/g)) {
    const name = match[1];
    if (name === "*") continue;
    const words = name
      .split(/[_$-]|(?<=[a-z0-9])(?=[A-Z])/)
      .map((w) => w.toLowerCase());
    if (words.some((w) => PATH_WORDS.has(w))) return match[0];
    if (/^\/api\/v\d+\/$/.test(path.slice(0, match.index))) return match[0];
  }
  return null;
}

/**
 * A path without its query string. A trailing parameter stays: some paths end in one
 * (`badges/${muid}`), so it is listed as `{muid}`. A query string built elsewhere must come from a
 * function whose every return is "" or starts with "?".
 */
export function normalizePath(path: string): string {
  return path.split("?")[0];
}

function lineOf(node: ts.Node): number {
  return (
    node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1
  );
}

/** Whether a node is in a `typeof` type, which reads no value. */
function inTypeQuery(node: ts.Node): boolean {
  for (let n = node.parent; n && !ts.isStatement(n); n = n.parent) {
    if (ts.isTypeQueryNode(n)) return true;
  }
  return false;
}

/**
 * In a file that makes clients, each call of the function that makes them that isn't one of the
 * known clients: a client this script doesn't know would go unchecked.
 */
function unknownClients(module: Module): ts.Node[] {
  const known = new Map<string, ts.VariableDeclaration>();
  const makers = new Set<string>();
  for (const statement of module.source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const d of statement.declarationList.declarations) {
      if (
        !ts.isIdentifier(d.name) ||
        !(
          CLIENTS.get(d.name.text) === module.file ||
          SESSION_CLIENTS.get(d.name.text) === module.file
        )
      ) {
        continue;
      }
      known.set(d.name.text, d);
      const init = d.initializer && unwrap(d.initializer);
      if (init && ts.isCallExpression(init))
        makers.add(init.expression.getText());
    }
  }
  const found: ts.Node[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && makers.has(node.expression.getText())) {
      let holder: ts.Node = node;
      while (
        ts.isParenthesizedExpression(holder.parent) ||
        ts.isAsExpression(holder.parent)
      ) {
        holder = holder.parent;
      }
      const declaration = holder.parent;
      const isKnown =
        ts.isVariableDeclaration(declaration) &&
        declaration.initializer === holder &&
        ts.isIdentifier(declaration.name) &&
        known.get(declaration.name.text) === declaration;
      if (!isKnown) found.push(node);
    }
    if (
      (ts.isFunctionDeclaration(node) || ts.isVariableDeclaration(node)) &&
      node.name &&
      ts.isIdentifier(node.name) &&
      makers.has(node.name.text) &&
      isExported(node)
    ) {
      found.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(module.source);
  return found;
}

/** Whether a run-time import whose path is built (`import(`@/api/${m}`)`) could name a client's file. */
function mayImportClient(file: string, spec: ts.Expression): boolean {
  const e = unwrap(spec);
  if (ts.isStringLiteralLike(e)) return false;
  const prefix = ts.isTemplateExpression(e) ? e.head.text : "";
  if (prefix === "") return true;
  const start = importBase(file, prefix);
  return (
    start !== null && [...CLIENT_FILES].some((made) => made.startsWith(start))
  );
}

/** The call a node is the object of: `node.get(...)`, if it is one. */
function callOn(node: ts.Expression): ts.CallExpression | null {
  const access = node.parent;
  if (
    !access ||
    !ts.isPropertyAccessExpression(access) ||
    access.expression !== node ||
    !METHODS.has(access.name.text)
  ) {
    return null;
  }
  const call = access.parent;
  return call && ts.isCallExpression(call) && call.expression === access
    ? call
    : null;
}

function scanFile(ctx: Context, module: Module, scan: Scan): void {
  const { source, file } = module;
  const feature = featureOf(file);
  const calls: { call: ts.CallExpression; pick?: Scope["pick"] }[] = [];
  const problem = (node: ts.Node, what: string) =>
    scan.problems.push(`${file}:${lineOf(node)}: ${what}`);

  // The names each client has here (local name → client), and the places they are used.
  const names = new Map<string, string>();
  const uses: { node: ts.Expression; client: string }[] = [];
  const clientOf = (name: ts.Node | undefined): string | undefined => {
    const literal =
      name && ts.isComputedPropertyName(name) ? name.expression : name;
    return literal &&
      (ts.isIdentifier(literal) || ts.isStringLiteralLike(literal)) &&
      CLIENTS.has(literal.text)
      ? literal.text
      : undefined;
  };
  // The file that makes a client, if a module specifier names one.
  const clientFile = (spec: ts.Node | undefined): string | undefined => {
    if (!spec || !ts.isStringLiteralLike(spec)) return undefined;
    const target = resolveImport(ctx, file, spec.text);
    return target && CLIENT_FILES.has(target.file) ? target.file : undefined;
  };
  // Namespace imports of a client's file: `import * as api from "@/api/client"`.
  const namespaces = new Map<string, string>();
  // In the file that makes a client, the client's own name, and no client it doesn't know.
  for (const [client, made] of CLIENTS) {
    if (made === file) names.set(client, client);
  }
  if (CLIENT_FILES.has(file)) {
    for (const node of unknownClients(module)) {
      problem(
        node,
        "a client this script doesn't know is made here: add it to CLIENTS (it sends no session) or SESSION_CLIENTS in scripts/check-public-calls.ts",
      );
    }
  }
  // Every import first: an import placed after its use still binds the name there.
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    const clause = statement.importClause;
    if (!clause || clause.isTypeOnly) continue;
    const bindings = clause.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) {
      const made = clientFile(statement.moduleSpecifier);
      if (made) namespaces.set(bindings.name.text, made);
      continue;
    }
    for (const spec of bindings?.elements ?? []) {
      const client = clientOf(spec.propertyName ?? spec.name);
      if (client && !spec.isTypeOnly) names.set(spec.name.text, client);
    }
  }
  const visit = (node: ts.Node): void => {
    if (ts.isImportSpecifier(node) || ts.isImportDeclaration(node)) {
      // Read above.
    } else if (
      ts.isExportDeclaration(node) &&
      !node.isTypeOnly &&
      (!node.exportClause || ts.isNamespaceExport(node.exportClause)) &&
      clientFile(node.moduleSpecifier)
    ) {
      problem(
        node,
        `${clientFile(node.moduleSpecifier)} is exported again: import the client by name where it is called`,
      );
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require")) &&
      clientFile(node.arguments[0])
    ) {
      problem(
        node,
        `${clientFile(node.arguments[0])} is imported at run time: import the client by name`,
      );
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require")) &&
      node.arguments[0] &&
      mayImportClient(file, node.arguments[0])
    ) {
      problem(
        node,
        `a run-time import whose path is built (${node.arguments[0].getText()}) may name a client's file: import the client by name`,
      );
    } else if (ts.isExportSpecifier(node)) {
      // Passed on under any name, its calls would be made where this script can't see them.
      const local = node.propertyName ?? node.name;
      const client =
        clientOf(local) ??
        (ts.isIdentifier(local) ? names.get(local.text) : undefined);
      if (client && !node.isTypeOnly && !node.parent.parent.isTypeOnly)
        problem(
          node,
          `${client} is exported again: call it where it is imported`,
        );
    } else if (ts.isBindingElement(node)) {
      const client = clientOf(node.propertyName ?? node.name);
      if (client)
        problem(
          node,
          `${client} is destructured: import it by name and call it`,
        );
    } else if (
      ts.isPropertyAccessExpression(node) &&
      CLIENTS.has(node.name.text)
    ) {
      uses.push({ node, client: node.name.text });
    } else if (
      ts.isElementAccessExpression(node) &&
      clientOf(node.argumentExpression)
    ) {
      uses.push({
        node,
        client: clientOf(node.argumentExpression) as string,
      });
    } else if (ts.isIdentifier(node) && names.has(node.text)) {
      const parent = node.parent;
      const declaration =
        ts.isImportSpecifier(parent) ||
        ts.isExportSpecifier(parent) ||
        inTypeQuery(node) ||
        (ts.isVariableDeclaration(parent) && parent.name === node) ||
        (ts.isPropertyAccessExpression(parent) && parent.name === node);
      if (!declaration)
        uses.push({ node, client: names.get(node.text) as string });
    } else if (ts.isIdentifier(node) && namespaces.has(node.text)) {
      // Only `api.name` or `api["name"]`: the client's uses are then found by its name.
      const parent = node.parent;
      const byName =
        ts.isNamespaceImport(parent) ||
        inTypeQuery(node) ||
        (ts.isPropertyAccessExpression(parent) && parent.expression === node) ||
        (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isElementAccessExpression(parent) &&
          parent.expression === node &&
          ts.isStringLiteralLike(parent.argumentExpression));
      if (!byName)
        problem(
          node,
          `${node.text} (${namespaces.get(node.text)}) is used other than by name: import the client by name`,
        );
    }
    ts.forEachChild(node, visit);
  };
  // Imports come first in a file, so every name is known before its uses.
  visit(source);

  for (const { node: use, client } of uses) {
    const direct = callOn(use);
    if (direct) {
      calls.push({ call: direct });
      continue;
    }
    // const client = publicApiClient, or cond ? apiClient : publicApiClient
    let holder: ts.Node = use;
    while (ts.isParenthesizedExpression(holder.parent)) holder = holder.parent;
    const conditional = ts.isConditionalExpression(holder.parent)
      ? holder.parent
      : null;
    // `(g ? publicApiClient : apiClient)`, in parentheses or a cast, is the same value.
    let top: ts.Node = conditional ?? holder;
    while (
      ts.isParenthesizedExpression(top.parent) ||
      ts.isAsExpression(top.parent) ||
      ts.isSatisfiesExpression(top.parent) ||
      ts.isNonNullExpression(top.parent)
    ) {
      top = top.parent;
    }
    const declaration = top.parent;
    const branchOk =
      !conditional ||
      conditional.whenTrue === holder ||
      conditional.whenFalse === holder;
    if (
      branchOk &&
      declaration &&
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer === top &&
      ts.isIdentifier(declaration.name) &&
      declaration.parent.flags & ts.NodeFlags.Const
    ) {
      const name = declaration.name.text;
      if (ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Export) {
        problem(
          declaration,
          `${name} (bound to ${client}) is exported: its calls would be made where this script can't see them`,
        );
        continue;
      }
      const pick = conditional
        ? {
            condition: conditional.condition,
            whenTrue: conditional.whenTrue === holder,
          }
        : undefined;
      // A const in a switch case is in scope in every case after it.
      let block: ts.Node = declaration.parent.parent.parent;
      if (ts.isCaseClause(block) || ts.isDefaultClause(block))
        block = block.parent;
      const visitBound = (node: ts.Node): void => {
        if (
          ts.isIdentifier(node) &&
          node.text === name &&
          node !== declaration.name &&
          !inTypeQuery(node) &&
          !(
            ts.isPropertyAccessExpression(node.parent) &&
            node.parent.name === node
          )
        ) {
          const call = callOn(node);
          if (call) calls.push({ call, pick });
          else
            problem(
              node,
              `${name} (bound to ${client}) is used other than by a call`,
            );
        }
        ts.forEachChild(node, visitBound);
      };
      visitBound(block);
      continue;
    }
    problem(use, `${client} is used other than by a direct call`);
  }

  for (const { call, pick } of calls) {
    const endpoint = call.arguments[0];
    const at = `${file}:${lineOf(call)}`;
    if (!endpoint) {
      problem(call, "a call without an endpoint");
      continue;
    }
    let paths: string[];
    try {
      paths = evaluate(ctx, { module, args: new Map(), pick }, endpoint, 0);
    } catch (error) {
      if (!(error instanceof Unresolved)) throw error;
      problem(
        call,
        `can't work out the endpoint of this call (${endpoint.getText()}): use a path from src/api/endpoints.ts or the feature's paths`,
      );
      continue;
    }
    for (const path of new Set(paths.map(normalizePath))) {
      if (path.includes(UNKNOWN) || !path.startsWith("/")) {
        problem(
          call,
          `can't work out the endpoint of this call (${endpoint.getText()} gives ${path})`,
        );
        continue;
      }
      const wide = widePlaceholder(path);
      if (wide) {
        problem(
          call,
          `${endpoint.getText()} gives ${path}: ${wide} may stand for any path. Call the client where the path is written out`,
        );
        continue;
      }
      scan.found.push({ key: `${path} | ${feature}`, at });
    }
  }
}

export function findings(root: string): Scan {
  const ctx: Context = { root, modules: new Map() };
  const scan: Scan = { found: [], problems: [] };
  for (const file of projectFiles(root)) {
    const module = load(ctx, file);
    if (module) scanFile(ctx, module, scan);
  }
  return scan;
}

interface Line {
  text: string;
  key: string;
  complete: boolean;
  reason: string;
}

function readList(text: string): Line[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const [path = "", feature = "", ...rest] = l.split(" | ");
      const reason = rest.join(" | ").trim();
      return {
        text: l,
        key: `${path.trim()} | ${feature.trim()}`,
        complete: Boolean(path.trim() && feature.trim() && reason),
        reason,
      };
    });
}

export function run(
  args: string[],
  io: { root: string; list?: string; error: (line: string) => void },
): number {
  const update = args.includes("--update");
  const listName = io.list ?? LIST;
  const listPath = isAbsolute(listName) ? listName : resolve(io.root, listName);
  if (!existsSync(listPath)) {
    io.error(
      `Public-call list not found: ${listPath}. Write it by hand: each line needs a reason.`,
    );
    return 1;
  }
  const scan = findings(io.root);
  const text = readFileSync(listPath, "utf8");
  const lines = readList(text);
  const checked = lines.filter((l) => !byHand(l.reason));
  const listed = new Set(checked.map((l) => l.key));
  const called = new Map<string, string>();
  for (const f of scan.found) if (!called.has(f.key)) called.set(f.key, f.at);
  const added = [...called].filter(([key]) => !listed.has(key));
  const gone = checked.filter((l) => !called.has(l.key));

  if (update) {
    const drop = new Set(gone.map((l) => l.text));
    const kept = text.split(/\r?\n/).filter((l) => !drop.has(l.trim()));
    writeFileSync(listPath, `${kept.join("\n").replace(/\n+$/, "")}\n`);
    for (const l of gone) io.error(`Removed: ${l.text}`);
    for (const [key, at] of added)
      io.error(
        `New call without a session (not added: write its reason by hand): ${key} (${at})`,
      );
    for (const p of scan.problems) io.error(p);
    return added.length || scan.problems.length ? 1 : 0;
  }

  for (const [key, at] of added)
    io.error(
      `Call without a session, not in the list: ${key} (${at}). Add it with the reason it needs no session.`,
    );
  for (const l of gone)
    io.error(
      `Listed endpoint is no longer called without a session, remove it: ${l.text}`,
    );
  for (const p of scan.problems) io.error(p);
  const noReason = lines.filter((l) => !l.complete);
  for (const l of noReason)
    io.error(`Line needs "<endpoint path> | <feature> | <reason>": ${l.text}`);
  const sorted = lines.every((l, i) => i === 0 || lines[i - 1].text <= l.text);
  if (!sorted) io.error(`${listName} is not sorted (plain code-unit order).`);
  const bad =
    added.length +
    gone.length +
    scan.problems.length +
    noReason.length +
    (sorted ? 0 : 1);
  if (bad === 0) {
    io.error(
      `Public calls OK: ${called.size} endpoints called without a session, all listed; ${lines.length - checked.length} lines added by hand not checked.`,
    );
  }
  return bad ? 1 : 0;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exit(
    run(process.argv.slice(2), {
      root: process.cwd(),
      error: (l) => console.error(l),
    }),
  );
}
