/**
 * Fail on a backend call made without a session that isn't in the list (issue 0033).
 *
 *   bun scripts/check-public-calls.ts            check
 *   bun scripts/check-public-calls.ts --update   remove listed endpoints that are no longer called
 *
 * Scans every file under src/ the build compiles (.ts, .tsx, .js, .jsx and their .m and .c forms;
 * tsconfig.json has allowJs), the files that make the clients included, except tests (*.test.*,
 * *.spec.*). It finds each call of publicApiClient or publicServerClient
 * .get/post/put/patch/delete, and of a local const bound to one
 * (`const client = authenticated ? apiClient : publicApiClient`), and works out the call's
 * endpoint path from its first argument:
 *   - string and template literals, `+`, local consts, and the parameters around the call; the
 *     nearest declaration of a name wins, and a let, a var, a loop or catch variable or a
 *     destructured name can't be followed;
 *   - `endpoints.*` and a feature's own path objects, following imports and re-exports, with the
 *     functions in them called (their parameters become `{name}`, and every value they can return
 *     counts). The last property with a key counts; it can't be followed when a spread or a
 *     computed key comes after it, or when some file changes the object (`paths.x = …`,
 *     `Object.assign(paths, …)`, also through an import or a const that names it);
 *   - a conditional on the same condition as the client's takes the client's public branch. The
 *     same condition is the same text, with no call or assignment in it, and each name in it the
 *     same declaration, one that can't change (a const, an import, a parameter never assigned).
 *     Any other conditional gives both paths.
 * The query string is dropped. A parameter stays in the path as `{name}`, at its end too
 * (`badges/${muid}`). A part it can't work out ({*}) is reported unless it is in the query string:
 * a query-string builder whose every return is "" or starts with "?" counts as one.
 *
 * A client is reached only by its name. Reported: a client's file imported as a namespace and used
 * other than as `ns.client` or `ns["client"]`, exported again (`export * from`), or imported at run
 * time (`import()`, `require`).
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
const CLIENT_FILES = new Set(CLIENTS.values());
const METHODS = new Set(["get", "post", "put", "patch", "delete"]);
// A part that can't be worked out. No "?" in it: the query string is cut at the first "?".
const UNKNOWN = "{*}";
const MAX_DEPTH = 40;

/** A call's endpoint that can't be worked out statically. */
class Unresolved extends Error {}

interface Module {
  file: string;
  source: ts.SourceFile;
}

interface Context {
  root: string;
  modules: Map<string, Module | null>;
  /** Names whose properties some file changes (mutatedNames), worked out once. */
  mutated?: Set<string>;
}

/** Where an expression is evaluated: its module, and the parameters bound to placeholders. */
interface Scope {
  module: Module;
  params: Set<string>;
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

function featureOf(file: string): string {
  const feature = /^src\/features\/([^/]+)\//.exec(file);
  if (feature) return feature[1];
  return file.split("/")[1] ?? file;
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

/** The project file an import specifier names, or null for a package. */
function resolveImport(
  ctx: Context,
  importer: string,
  spec: string,
): Module | null {
  let base: string;
  if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
  else if (spec.startsWith(".")) {
    base = posix.normalize(posix.join(posix.dirname(importer), spec));
  } else return null;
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
    base,
    // An ESM-style import of "./x.js" names x.ts.
    ...(/\.[cm]?js$/.test(base) ? [base.replace(/js$/, "ts")] : []),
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
  | { kind: "param" };

/** A name exported by a module, following re-exports. */
function exported(
  ctx: Context,
  module: Module,
  name: string,
  depth: number,
): Binding | null {
  if (depth > MAX_DEPTH) return null;
  for (const statement of module.source.statements) {
    const init = constInitializer(statement, name);
    if (
      init &&
      ts.getCombinedModifierFlags(
        ts.isVariableStatement(statement)
          ? statement.declarationList.declarations[0]
          : (statement as ts.FunctionDeclaration),
      ) & ts.ModifierFlags.Export
    ) {
      return { kind: "value", node: init, module };
    }
    if (!ts.isExportDeclaration(statement) || statement.isTypeOnly) continue;
    const from =
      statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)
        ? resolveImport(ctx, module.file, statement.moduleSpecifier.text)
        : null;
    const clause = statement.exportClause;
    if (!clause) {
      // export * from "..."
      const found = from ? exported(ctx, from, name, depth + 1) : null;
      if (found) return found;
      continue;
    }
    if (!ts.isNamedExports(clause)) continue;
    for (const spec of clause.elements) {
      if (spec.name.text !== name) continue;
      const local = (spec.propertyName ?? spec.name).text;
      if (from) return exported(ctx, from, local, depth + 1);
      return moduleBinding(ctx, module, local, depth + 1);
    }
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
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const spec of bindings.elements) {
      if (spec.name.text !== name) continue;
      const from = resolveImport(
        ctx,
        module.file,
        statement.moduleSpecifier.text,
      );
      return from
        ? exported(ctx, from, (spec.propertyName ?? spec.name).text, depth + 1)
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

/** Every node under `node` in its own function: nested functions and classes are skipped. */
function walkOwn(node: ts.Node, visit: (n: ts.Node) => void): void {
  ts.forEachChild(node, (child) => {
    visit(child);
    if (!isFunctionLike(child) && !ts.isClassLike(child)) walkOwn(child, visit);
  });
}

/** A `var` that binds `name` anywhere in a function's body or a file's top level, which it hoists. */
function hoistedVar(
  scope: ts.FunctionLikeDeclaration | ts.SourceFile,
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
    if (isFunctionLike(node) || ts.isSourceFile(node)) {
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
  if (ts.isPropertyAccessExpression(e)) return stable(e.expression);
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
        n.operand.text === name)
    ) {
      assigned = true;
    }
    if (!assigned) ts.forEachChild(n, visit);
  };
  visit(fn);
  return assigned;
}

/** Whether a declaration's value can't change after it is made. */
function fixed(declaration: ts.Node | null, name: string): boolean {
  if (declaration === null) return true; // a global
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
  return (
    ts.isImportClause(declaration) ||
    ts.isImportSpecifier(declaration) ||
    ts.isNamespaceImport(declaration) ||
    ts.isFunctionDeclaration(declaration) ||
    ts.isClassDeclaration(declaration) ||
    ts.isEnumDeclaration(declaration)
  );
}

/**
 * Whether two conditions are the same value: the same text, with no call or assignment in it, and
 * each name in it the same declaration, one that can't change in between.
 */
function sameCondition(a: ts.Expression, b: ts.Expression): boolean {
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
        fixed(declaration, id.text)
      );
    })
  );
}

/** The identifier a chain of property accesses starts from, if any. */
function rootName(e: ts.Expression): ts.Identifier | null {
  let node = unwrap(e);
  while (
    ts.isPropertyAccessExpression(node) ||
    ts.isElementAccessExpression(node)
  ) {
    node = unwrap(node.expression);
  }
  return ts.isIdentifier(node) ? node : null;
}

/** The name `local` has in the module it is imported from, if it is imported. */
function importedName(module: Module, local: string): string | null {
  for (const statement of module.source.statements) {
    const found = declaredIn(statement, local);
    if (found && ts.isImportSpecifier(found)) {
      return (found.propertyName ?? found.name).text;
    }
  }
  return null;
}

/**
 * The names whose properties some source file changes: `x.a = …`, `x.a++`, `delete x.a`,
 * `Object.assign(x, …)`, under the local name, the name it is imported as, and the name a const
 * or let it changes through was given from (`const p = paths; p.x = …` changes paths). A path
 * object with one of these names isn't followed: its value may not be what its literal says.
 */
function mutatedNames(ctx: Context): Set<string> {
  if (ctx.mutated) return ctx.mutated;
  const names = new Set<string>();
  const add = (module: Module, target: ts.Expression, depth = 0): void => {
    const root = rootName(target);
    if (!root || depth > MAX_DEPTH) return;
    names.add(root.text);
    const original = importedName(module, root.text);
    if (original) names.add(original);
    const declaration = declarationOf(root, root.text);
    if (
      declaration &&
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer
    ) {
      add(module, declaration.initializer, depth + 1);
    }
  };
  const targets = (module: Module, left: ts.Node): void => {
    const e = ts.isExpression(left) ? unwrap(left) : left;
    if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) {
      add(module, e);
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
  for (const file of sourceFiles(join(ctx.root, "src"), ctx.root)) {
    const module = load(ctx, file);
    if (!module) continue;
    const visit = (n: ts.Node): void => {
      if (
        ts.isBinaryExpression(n) &&
        n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
        n.operatorToken.kind <= ts.SyntaxKind.LastAssignment
      ) {
        targets(module, n.left);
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
  ctx.mutated = names;
  return names;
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
  if (scope.params.has(name)) return { kind: "param" };
  for (let node = at.parent; node; node = node.parent) {
    for (const statement of scopeStatements(node) ?? []) {
      const found = declares(statement, name);
      if (found === "other") return null;
      if (found) return { kind: "value", node: found, module: scope.module };
    }
    // A var anywhere in the function (or at the file's top level) is hoisted over an outer const.
    if (
      (isFunctionLike(node) || ts.isSourceFile(node)) &&
      hoistedVar(node, name)
    ) {
      return null;
    }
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
      if (param) return ts.isIdentifier(param.name) ? { kind: "param" } : null;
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

/** An expression resolved through names and property accesses to the node that holds its value. */
function resolveNode(
  ctx: Context,
  scope: Scope,
  node: ts.Expression,
  depth: number,
): { node: ts.Expression; scope: Scope } | { param: string } | null {
  if (depth > MAX_DEPTH) return null;
  const e = unwrap(node);
  if (ts.isIdentifier(e)) {
    const binding = lookup(ctx, scope, e, e.text, depth);
    if (!binding) return null;
    if (binding.kind === "param") return { param: e.text };
    const next: Scope =
      binding.module === scope.module
        ? scope
        : { module: binding.module, params: new Set(), pick: scope.pick };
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
    // An object some file changes may not hold what its literal says.
    const root = rootName(e.expression);
    if (root) {
      const mutated = mutatedNames(ctx);
      const original = importedName(scope.module, root.text);
      if (mutated.has(root.text) || (original && mutated.has(original))) {
        return null;
      }
    }
    const owner = resolveNode(ctx, scope, e.expression, depth + 1);
    if (!owner || "param" in owner) return null;
    const object = unwrap(owner.node);
    if (!ts.isObjectLiteralExpression(object)) return null;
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
      let parts: string[];
      try {
        parts = evaluate(ctx, scope, span.expression, depth + 1);
      } catch (error) {
        if (!(error instanceof Unresolved)) throw error;
        parts = [UNKNOWN];
      }
      out = product(out, parts).map((s) => s + span.literal.text);
    }
    return out;
  }
  if (
    ts.isBinaryExpression(e) &&
    e.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    return product(
      evaluate(ctx, scope, e.left, depth + 1),
      evaluate(ctx, scope, e.right, depth + 1),
    );
  }
  if (ts.isConditionalExpression(e)) {
    if (scope.pick && sameCondition(e.condition, scope.pick.condition)) {
      return evaluate(
        ctx,
        scope,
        scope.pick.whenTrue ? e.whenTrue : e.whenFalse,
        depth + 1,
      );
    }
    return [
      ...evaluate(ctx, scope, e.whenTrue, depth + 1),
      ...evaluate(ctx, scope, e.whenFalse, depth + 1),
    ];
  }
  if (ts.isCallExpression(e)) {
    const callee = resolveNode(ctx, scope, e.expression, depth + 1);
    if (!callee || "param" in callee) throw new Unresolved();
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
    const params = new Set(
      fn.parameters.flatMap((p) =>
        ts.isIdentifier(p.name) ? [p.name.text] : [],
      ),
    );
    const inner: Scope = { ...callee.scope, params };
    const body = fn.body;
    if (!body) throw new Unresolved();
    if (!ts.isBlock(body)) return evaluate(ctx, inner, body, depth + 1);
    // Every value it can return; one that can't be worked out is {*}. So a query-string builder
    // (`return qs ? `?${qs}` : ""`) gives "?{*}" and "", which end at the query string.
    const returns = returnsOf(body);
    if (returns.length === 0) throw new Unresolved();
    return returns.flatMap((r) => {
      if (!r.expression) throw new Unresolved();
      try {
        return evaluate(ctx, inner, r.expression, depth + 1);
      } catch (error) {
        if (!(error instanceof Unresolved)) throw error;
        return [UNKNOWN];
      }
    });
  }
  if (
    ts.isIdentifier(e) ||
    ts.isPropertyAccessExpression(e) ||
    ts.isElementAccessExpression(e)
  ) {
    const resolved = resolveNode(ctx, scope, e, depth + 1);
    if (!resolved) throw new Unresolved();
    if ("param" in resolved) return [`{${resolved.param}}`];
    if (resolved.node === e) throw new Unresolved();
    return evaluate(ctx, resolved.scope, resolved.node, depth + 1);
  }
  throw new Unresolved();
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
  // In the file that makes a client, the client's own name.
  for (const [client, made] of CLIENTS) {
    if (made === file) names.set(client, client);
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
        ts.isTypeQueryNode(parent) ||
        (ts.isVariableDeclaration(parent) && parent.name === node) ||
        (ts.isPropertyAccessExpression(parent) && parent.name === node);
      if (!declaration)
        uses.push({ node, client: names.get(node.text) as string });
    } else if (ts.isIdentifier(node) && namespaces.has(node.text)) {
      // Only `api.name` or `api["name"]`: the client's uses are then found by its name.
      const parent = node.parent;
      const byName =
        ts.isNamespaceImport(parent) ||
        ts.isTypeQueryNode(parent) ||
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
    const declaration = (conditional ?? holder).parent;
    const branchOk =
      !conditional ||
      conditional.whenTrue === holder ||
      conditional.whenFalse === holder;
    if (
      branchOk &&
      declaration &&
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer === (conditional ?? holder) &&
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
          !ts.isTypeQueryNode(node.parent) &&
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
      paths = evaluate(ctx, { module, params: new Set(), pick }, endpoint, 0);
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
      scan.found.push({ key: `${path} | ${feature}`, at });
    }
  }
}

export function findings(root: string): Scan {
  const ctx: Context = { root, modules: new Map() };
  const scan: Scan = { found: [], problems: [] };
  for (const file of sourceFiles(join(root, "src"), root)) {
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
