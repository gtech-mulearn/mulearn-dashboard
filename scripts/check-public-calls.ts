/**
 * Fail on a backend call made without a session that isn't in the list (issue 0033).
 *
 *   bun scripts/check-public-calls.ts            check
 *   bun scripts/check-public-calls.ts --update   remove listed endpoints that are no longer called
 *
 * Scans every file under src/ and config/ the build compiles (.ts, .tsx, .js, .jsx and their .m and
 * .c forms; tsconfig.json has allowJs), the files that make the clients included, except tests
 * (*.test.*, *.spec.*). Imports resolve through `@/`, `config/` and relative paths, `.` and `..`
 * in them too, an ESM `.js` also to its `.ts` or `.tsx`. Two files one import could name
 * (x.ts and x.js) are reported: the build may take the one the script doesn't. It finds each call of publicApiClient or publicServerClient
 * .get/post/put/patch/delete, and of a local const bound to one
 * (`const client = authenticated ? apiClient : publicApiClient`), and works out the call's
 * endpoint path from its first argument:
 *   - string and template literals, `+`, local consts, and the parameters around the call; the
 *     nearest declaration of a name wins, and a let, a var, a loop or catch variable, a destructured
 *     name or a parameter that is assigned can't be followed;
 *   - in a function called from the call (a helper), each parameter takes the argument the caller
 *     passed, worked out where the call is, or its default when none is passed; a spread or a rest
 *     parameter can't be followed, and a TypeScript `this` parameter takes no argument. Every
 *     value it can return counts, and "undefined" too when it may reach its end without a return
 *     (only return, throw, blocks, if with else, try, and a switch with a default and no break of
 *     its own are taken to leave; a loop or a label may reach the end). An argument
 *     that is itself only a parameter keeps the helper's own `{name}`, so an endpoint has one name
 *     for it whoever calls, unless its own name says it holds a path. A function or class
 *     expression's own name, and a function declaration whose name is assigned anywhere in its
 *     file, can't be followed;
 *   - `endpoints.*` and a feature's own path objects, following imports, default and namespace
 *     imports, and re-exports (own and named exports before `export *`, which never passes on a
 *     default), with the functions in them called the same way; a call to seg() (src/api/paths.ts)
 *     gives its value's paths with each written part encoded, a placeholder staying one. Only an
 *     object literal passed straight to definePaths (src/api/paths.ts) is followed, an object
 *     nested in it too: that freezes it before any other code can reach it, so a write through
 *     any name throws and the literal is what a call reads. A plain object, one frozen any other
 *     way, one passed to definePaths through a name, a getter, or `__proto__` can't be followed.
 *     The last property with a key counts; it can't be followed when a spread or a computed key
 *     comes after it;
 *   - a conditional on the same condition as the client's takes the client's public branch. The
 *     same condition is the same text, with no call or assignment in it, and each name in it the
 *     same declaration, one that can't change: a const, an enum, a namespace import, an import of
 *     a const or of a function never assigned, a parameter never assigned (followed to the
 *     argument passed for it), the global `undefined`. A property read can change. Any other
 *     conditional gives both paths.
 * The query string is dropped. A parameter stays in the path as `{name}`, at its end too
 * (`badges/${muid}`). A part it can't work out ({*}) is reported unless it is in the query string:
 * a query-string builder whose every return is "" or starts with "?" counts as one, and so does
 * everything after a `+` whose left side always has a "?". Each path must have the shape
 * `/api/v<n>/<written segment>/…`: every segment written out (letters, digits, `.`, `_`, `~`, `-`;
 * not `.` or `..`) or exactly one `{name}`, where the name has no word that says it holds a path,
 * such as path, url, endpoint, route, prefix or segment (`subPath`, `pathname`). Any other shape,
 * a placeholder glued to written text or right after the version included, may reach any
 * endpoint and is reported. More than 256 paths from one call is reported as one it can't work
 * out.
 *
 * What a caller passes for a placeholder isn't checked (`show(window.location.pathname)` lists
 * `{id}`). The gateways refuse at run time a path with a `.` or `..` segment, an empty segment, an
 * encoded slash, a backslash or a `#` (src/api/request-path.ts), so a value can't leave its path's
 * written prefix, and the path objects' functions encode their values with seg() (dashboard #712).
 * A value written inline into a path can still add segments, or end it early with a `?`, until
 * those are encoded too (dashboard #714).
 *
 * A client is reached only by its name. Reported: a client's file imported as a namespace and used
 * other than as `ns.client` or `ns["client"]`, exported again (`export * from`), or imported at run
 * time (`import()`, `require`, also with a built path that could name the file). In the files that
 * make the clients, each known client (publicApiClient, publicServerClient, apiClient,
 * serverApiClient) must be made by a call to a function declared, unexported, at the top of that
 * file, and that function's name used for nothing else but a type (an export, an alias, another
 * call). What that function calls isn't followed: src/api/client.test.ts and server.test.ts pin
 * each file's exports, so a new export fails them until it is classified: one that sends no
 * session goes in CLIENTS; one that sends the session when there is one (apiClient, authedFetch,
 * serverApiClient) needs nothing here. They also check that those send the session.
 *
 * The clients never let a call's options change its session: an Authorization header in
 * `options.headers` is dropped, and the client's own method and session always win.
 *
 * Not seen: a fetch() made without a client (list it by hand as "raw fetch"), and a client's file
 * reached through a bundler feature (`require.context`, an import with a `?query`).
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
/** The function that freezes a path object and every object in it (frozenLiteral). */
const PATHS_HELPER = { file: "src/api/paths.ts", name: "definePaths" };
/** The function that encodes a value as it goes into a path (encodedWritten). */
const SEG_HELPER = { file: "src/api/paths.ts", name: "seg" };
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
// Parts of a placeholder's name that say it holds a path, or part of one, not an id: found
// anywhere in the name (`subpath`, `pathname`, `endpointUrl`). "uri" counts only as a whole word.
const PATH_WORDS = [
  "path",
  "url",
  "endpoint",
  "route",
  "href",
  "prefix",
  "suffix",
  "resource",
  "segment",
];

/** A call's endpoint that can't be worked out statically. */
class Unresolved extends Error {}

interface Module {
  file: string;
  source: ts.SourceFile;
}

interface Context {
  root: string;
  modules: Map<string, Module | null>;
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
  if (spec.startsWith("@/")) return posix.normalize(`src/${spec.slice(2)}`);
  if (spec.startsWith("config/")) return posix.normalize(spec);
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

/**
 * Whether a function declaration's name is never assigned in its file (`mk = other`), which a .js
 * file or a @ts-expect-error allows: one that is can't be followed. Any assignment to the name counts,
 * a shadowing one too.
 */
function unchangedFunction(statement: ts.FunctionDeclaration): boolean {
  const name = statement.name?.text;
  return !name || !assignedIn(statement.getSourceFile(), name);
}

function constInitializer(
  statement: ts.Statement,
  name: string,
): ts.Expression | undefined {
  if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) {
    return unchangedFunction(statement)
      ? (statement as unknown as ts.Expression)
      : undefined;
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
    return ts.isFunctionDeclaration(statement) && unchangedFunction(statement)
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
    // Followed when called, like a const arrow function, unless its name is assigned.
    return unchangedFunction(statement)
      ? (statement as unknown as ts.Expression)
      : "other";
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
    // Inside a named function or class expression, its own name is the function or class.
    if (
      (ts.isFunctionExpression(node) || ts.isClassExpression(node)) &&
      node.name?.text === name
    ) {
      return null;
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

/** Whether `callee` names `helper`, a function declared in src/api/paths.ts and never assigned. */
function isHelper(
  ctx: Context,
  module: Module,
  callee: ts.Expression,
  helper: { file: string; name: string },
  depth: number,
): boolean {
  const e = unwrap(callee);
  if (!ts.isIdentifier(e)) return false;
  const binding = lookup(ctx, { module, args: new Map() }, e, e.text, depth);
  if (binding?.kind !== "value") return false;
  const node = binding.node as ts.Node;
  return (
    binding.module.file === helper.file &&
    ts.isFunctionDeclaration(node) &&
    node.name?.text === helper.name &&
    !assignedIn(binding.module.source, helper.name)
  );
}

/**
 * A value's path as seg() sends it: each written part encoded, each placeholder kept, since a
 * placeholder stands for one value and seg() keeps a value in its one segment.
 */
function encodedWritten(path: string): string {
  return path
    .split(/(\{[^}]*\})/)
    .map((part, i) => (i % 2 === 1 ? part : encodeURIComponent(part)))
    .join("");
}

/**
 * Whether an object literal is frozen for good: the argument of definePaths(), or an object one
 * holds as a property's value, at any depth. definePaths freezes them all as the module loads,
 * before any other code can reach them, so nothing done through any name can change them.
 */
function frozenLiteral(
  ctx: Context,
  module: Module,
  object: ts.ObjectLiteralExpression,
  depth: number,
): boolean {
  let node: ts.Node = object;
  for (;;) {
    const parent = node.parent;
    if (
      ts.isParenthesizedExpression(parent) ||
      ts.isAsExpression(parent) ||
      ts.isSatisfiesExpression(parent) ||
      ts.isTypeAssertionExpression(parent)
    ) {
      node = parent;
    } else if (
      ts.isPropertyAssignment(parent) &&
      parent.initializer === node &&
      ts.isObjectLiteralExpression(parent.parent)
    ) {
      node = parent.parent;
    } else {
      return (
        ts.isCallExpression(parent) &&
        parent.arguments.length === 1 &&
        parent.arguments[0] === node &&
        isHelper(ctx, module, parent.expression, PATHS_HELPER, depth)
      );
    }
  }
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
    // Any other object may not hold what its literal says by the time the call is made.
    if (!frozenLiteral(ctx, owner.scope.module, object, depth + 1)) return null;
    // `__proto__` reads the prototype, which definePaths doesn't freeze, not a property.
    if (key === "__proto__") return null;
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
  // definePaths(x) holds what x holds, frozen.
  if (
    ts.isCallExpression(e) &&
    e.arguments.length === 1 &&
    !ts.isSpreadElement(e.arguments[0]) &&
    isHelper(ctx, scope.module, e.expression, PATHS_HELPER, depth + 1)
  ) {
    return resolveNode(ctx, scope, e.arguments[0], depth + 1);
  }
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

/**
 * Whether running these statements in order always returns or throws before their end. Only
 * return, throw, blocks, if with else, try, and a switch with a default and no break of its own
 * are understood; anything else (a loop, a label) may reach the end.
 */
function alwaysLeaves(statements: readonly ts.Statement[]): boolean {
  return statements.some(leaves);
}

function leaves(statement: ts.Statement): boolean {
  if (ts.isReturnStatement(statement) || ts.isThrowStatement(statement)) {
    return true;
  }
  if (ts.isBlock(statement)) return alwaysLeaves(statement.statements);
  if (ts.isIfStatement(statement)) {
    return (
      statement.elseStatement !== undefined &&
      leaves(statement.thenStatement) &&
      leaves(statement.elseStatement)
    );
  }
  if (ts.isTryStatement(statement)) {
    if (statement.finallyBlock && leaves(statement.finallyBlock)) return true;
    return (
      leaves(statement.tryBlock) &&
      (!statement.catchClause || leaves(statement.catchClause.block))
    );
  }
  if (ts.isSwitchStatement(statement)) {
    // A clause may run on into the next; the last must leave, and nothing may break out.
    const clauses = statement.caseBlock.clauses;
    const last = clauses[clauses.length - 1];
    return (
      clauses.some((clause) => ts.isDefaultClause(clause)) &&
      last !== undefined &&
      alwaysLeaves(last.statements) &&
      !breaksOut(statement.caseBlock)
    );
  }
  return false;
}

/** Whether a break inside `node` ends the switch it belongs to (not a loop or switch inside). */
function breaksOut(node: ts.Node): boolean {
  let found = false;
  const visit = (child: ts.Node): void => {
    if (found) return;
    if (ts.isBreakStatement(child)) {
      found = true;
      return;
    }
    // A break in a loop or switch inside ends that one. A labelled break there can't end this
    // switch either: a label around it would make a labelled statement, which never counts as
    // leaving. One outside them counts, whatever its label.
    if (
      ts.isIterationStatement(child, false) ||
      ts.isSwitchStatement(child) ||
      isFunctionLike(child) ||
      ts.isClassLike(child)
    ) {
      return;
    }
    ts.forEachChild(child, visit);
  };
  ts.forEachChild(node, visit);
  return found;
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
    // seg(value) gives the value's paths, encoded as it sends them; a part it can't work out
    // stays {*}.
    const [only] = e.arguments;
    if (
      e.arguments.length === 1 &&
      only &&
      !ts.isSpreadElement(only) &&
      isHelper(ctx, scope.module, e.expression, SEG_HELPER, depth + 1)
    ) {
      return few(
        orUnknown(() => evaluate(ctx, scope, only, depth + 1)).map(
          encodedWritten,
        ),
      );
    }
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
    // A TypeScript `this` parameter takes no argument: the first argument fills the next one.
    const parameters = fn.parameters.filter(
      (p) => !(ts.isIdentifier(p.name) && p.name.text === "this"),
    );
    parameters.forEach((parameter, i) => {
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
    // (`return qs ? `?${qs}` : ""`) gives "?{*}" and "", which end at the query string. A function
    // that may reach its end returns undefined there, which a template or + spells "undefined".
    const returns = returnsOf(body);
    if (returns.length === 0) throw new Unresolved();
    return few([
      ...returns.flatMap((r) => {
        const value = r.expression;
        if (!value) throw new Unresolved();
        return orUnknown(() => evaluate(ctx, inner, value, depth + 1));
      }),
      ...(alwaysLeaves(body.statements) ? [] : ["undefined"]),
    ]);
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
      // placeholder is `{name}` under this parameter's name, so an endpoint has one key whatever
      // its callers call their own variables, unless the caller's name says it holds a path. A
      // part it can't work out stays one.
      const own = `{${resolved.param}}`;
      const given = resolved.arg;
      if (!given) return [own];
      return few(
        orUnknown(() => evaluate(ctx, given.scope, given.node, depth + 1)).map(
          (v) => {
            const only = /^\{([^}]*)\}$/.exec(v);
            return only && only[1] !== "*" && !pathWorded(only[1]) ? own : v;
          },
        ),
      );
    }
    if (resolved.node === e) throw new Unresolved();
    return evaluate(ctx, resolved.scope, resolved.node, depth + 1);
  }
  throw new Unresolved();
}

/** Whether a placeholder's name says it holds a path, or part of one, not an id (`subpath`). */
function pathWorded(name: string): boolean {
  const lower = name.toLowerCase();
  if (PATH_WORDS.some((word) => lower.includes(word))) return true;
  return name
    .split(/[_$-]|(?<=[a-z0-9])(?=[A-Z])/)
    .some((word) => word.toLowerCase() === "uri");
}

/**
 * What is wrong with a path's shape, or null. A listed path starts with /api/v<n>/ and a written
 * segment; after that each segment is written out (no "." or "..") or is one placeholder whose
 * name doesn't say it holds a path. A placeholder anywhere else may stand for any path, not one id.
 */
export function pathShapeProblem(path: string): string | null {
  const version = /^\/api\/v\d+\//.exec(path);
  if (!version) return "it doesn't start with /api/v<n>/ and a written segment";
  const segments = path.slice(version[0].length).split("/");
  if (segments.at(-1) === "") segments.pop();
  if (segments.length === 0) {
    return "it doesn't start with /api/v<n>/ and a written segment";
  }
  for (const [i, segment] of segments.entries()) {
    const placeholder = /^\{([^}]*)\}$/.exec(segment);
    if (placeholder) {
      if (i === 0) {
        return `${segment} comes right after the version, so it may stand for any path`;
      }
      if (pathWorded(placeholder[1])) {
        return `${segment} may stand for any path: its name says it holds one`;
      }
    } else if (
      segment === "." ||
      segment === ".." ||
      !/^[A-Za-z0-9._~-]+$/.test(segment)
    ) {
      return `the segment "${segment}" isn't a written-out name or one whole placeholder`;
    }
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
 * In a file that makes clients, every use of a function that makes them other than making one of
 * the known clients: a client this script doesn't know would go unchecked. The function must be
 * declared in the file and not exported; each mention of it is its declaration, the call that
 * makes a known client, or a type (`typeof make`). An alias, an export of any kind, a call made
 * anywhere else or a value passed on is reported, and so is a known client made some other way.
 */
const MAKER_FIX =
  "keep the function unexported in this file and call it only to make the clients in CLIENTS (they send no session) or SESSION_CLIENTS in scripts/check-public-calls.ts";

function unknownClients(module: Module): { node: ts.Node; why: string }[] {
  const found: { node: ts.Node; why: string }[] = [];
  // The callee of each call that makes a known client, and the names those callees have.
  const makes = new Set<ts.Node>();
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
      const init = d.initializer && unwrap(d.initializer);
      if (
        init &&
        ts.isCallExpression(init) &&
        ts.isIdentifier(init.expression)
      ) {
        makes.add(init.expression);
        makers.add(init.expression.text);
      } else {
        found.push({
          node: d,
          why: `this client isn't made by a call to a function named here, so the script can't tell what else makes clients: ${MAKER_FIX}`,
        });
      }
    }
  }
  const declared = new Set<string>();
  for (const statement of module.source.statements) {
    const declarations = ts.isFunctionDeclaration(statement)
      ? [statement]
      : ts.isVariableStatement(statement)
        ? statement.declarationList.declarations
        : [];
    for (const d of declarations) {
      if (d.name && ts.isIdentifier(d.name) && makers.has(d.name.text)) {
        declared.add(d.name.text);
        if (isExported(d)) {
          found.push({
            node: d,
            why: `the function that makes the clients is exported, so any file could make a client this script doesn't know: ${MAKER_FIX}`,
          });
        }
      }
    }
  }
  // A maker imported from elsewhere may be used there without this file seeing it.
  for (const callee of makes) {
    if (!declared.has((callee as ts.Identifier).text)) {
      found.push({
        node: callee,
        why: `the function that makes this client isn't declared at the top of this file, so other files may call it to make clients this script doesn't know: ${MAKER_FIX}`,
      });
    }
  }
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node) && makers.has(node.text) && !makes.has(node)) {
      const parent = node.parent;
      const isName =
        (ts.isFunctionDeclaration(parent) ||
          ts.isVariableDeclaration(parent)) &&
        parent.name === node &&
        parent.parent !== undefined &&
        (ts.isSourceFile(parent.parent) ||
          (ts.isVariableDeclarationList(parent.parent) &&
            ts.isVariableStatement(parent.parent.parent) &&
            ts.isSourceFile(parent.parent.parent.parent)));
      const isKeyOrMember =
        ((ts.isPropertyAccessExpression(parent) ||
          ts.isPropertyAssignment(parent) ||
          ts.isMethodDeclaration(parent) ||
          ts.isPropertyDeclaration(parent) ||
          ts.isPropertySignature(parent) ||
          ts.isMethodSignature(parent)) &&
          parent.name === node) ||
        (ts.isQualifiedName(parent) && parent.right === node);
      if (!isName && !isKeyOrMember && !inTypeQuery(node)) {
        found.push({
          node,
          why: `the function that makes the clients is used here other than to make a known client, so a client this script doesn't know could be made: ${MAKER_FIX}`,
        });
      }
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
    for (const { node, why } of unknownClients(module)) problem(node, why);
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
      const shape = pathShapeProblem(path);
      if (shape) {
        problem(
          call,
          `${endpoint.getText()} gives ${path}: ${shape}. Call the client with a path written out, a placeholder only for an id`,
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
  const files = projectFiles(root);
  // Two files one import could name (`./x` for x.ts and x.tsx): which one the bundler takes
  // depends on its own order, so the script might read the other.
  const byBase = new Map<string, string[]>();
  for (const file of files) {
    const base = file.replace(SOURCE, "");
    byBase.set(base, [...(byBase.get(base) ?? []), file]);
  }
  for (const same of byBase.values()) {
    if (same.length > 1) {
      scan.problems.push(
        `${same.join(", ")}: one import can name any of these files; rename all but one`,
      );
    }
  }
  for (const file of files) {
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
