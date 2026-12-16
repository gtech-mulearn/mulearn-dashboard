// biome-ignore-all lint/suspicious/noTemplateCurlyInString: the fixtures are source code with template literals in it
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  findings,
  LIST,
  normalizePath,
  pathShapeProblem,
  RAW_FETCH,
  run,
} from "./check-public-calls";

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "public-calls-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const MAKE = "function make(_: boolean) { return {} as never; }\n";
const BASE = {
  "src/api/client.ts": `${MAKE}export const apiClient = make(true);\nexport const publicApiClient = make(false);\n`,
  "src/api/server.ts": `${MAKE}export const serverApiClient = make(true);\nexport const publicServerClient = make(false);\n`,
  "src/api/paths.ts":
    "export function definePaths<T extends object>(paths: T): T { return paths; }\n",
  "src/api/endpoints.ts": [
    'import { definePaths } from "./paths";',
    "const PROFILE = '/api/v1/profile/';",
    "export const endpoints = definePaths({",
    "  ig: {",
    '    list: (orderBy?: string) => orderBy ? `/api/v1/ig/list/?order_by=${orderBy}` : "/api/v1/ig/list/",',
    "    detail: (id: string) => `/api/v1/public/ig/${id}/`,",
    "  },",
    "  profile: { public: (muid: string) => `${PROFILE}${muid}/` },",
    "} as const);",
    "",
  ].join("\n"),
  "src/api/index.ts": 'export { endpoints } from "./endpoints";\n',
};

function keys(root: string): string[] {
  return [...new Set(findings(root).found.map((f) => f.key))].sort();
}

describe("pathShapeProblem", () => {
  it("passes written segments and single id placeholders after a written segment", () => {
    for (const path of [
      "/api/v1/public/ig/{id}/",
      "/api/v2/a.b_c~d-e/{muid}/x/",
      "/api/v1/security/{security}/",
      "/api/v1/x/{curious}",
    ]) {
      expect(pathShapeProblem(path)).toBeNull();
    }
  });

  it("reports any other shape", () => {
    for (const path of [
      "/api/{version}/x/",
      "/v1/x/",
      "/api/v1/{id}/",
      "/api/v1/x/{subPath}/",
      "/api/v1/x/{pathname}/",
      "/api/v1/x/{sourceUri}/",
      "/api/v1/x/{uri}/",
      "/api/v1/x/{resource_name}/",
      "/api/v1/x/public{id}/",
      "/api/v1/x/../y/",
      "/api/v1/x/./y/",
      "/api/v1/x//y/",
      "/api/v1/x/a b/",
      "/api/v1/x/%2e%2e/",
      "/api/v1/",
      "/api/v1",
    ]) {
      expect(pathShapeProblem(path), path).not.toBeNull();
    }
  });
});

describe("findings", () => {
  it("finds direct calls, with endpoints from a barrel, arrow functions and literals", () => {
    const root = tree({
      ...BASE,
      "src/features/ig/api/ig.api.ts": [
        'import { endpoints } from "@/api";',
        'import { publicApiClient } from "@/api/client";',
        "export const list = (o?: string) => publicApiClient.get(endpoints.ig.list(o));",
        "export const one = (id: string) => publicApiClient.get(endpoints.ig.detail(id));",
        'export const raw = () => publicApiClient.post("/api/v1/raw/", {});',
        "",
      ].join("\n"),
      "src/features/profile/api/profile.api.ts": [
        'import { endpoints } from "@/api/endpoints";',
        'import { publicApiClient as pub } from "@/api/client";',
        "export const get = (muid: string) => pub.get(endpoints.profile.public(muid));",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/ig/list/ | ig",
      "/api/v1/profile/{muid}/ | profile",
      "/api/v1/public/ig/{id}/ | ig",
      "/api/v1/raw/ | ig",
    ]);
    expect(findings(root).problems).toEqual([]);
  });

  it("follows a client chosen by a condition, and takes the public branch of the same condition", () => {
    const root = tree({
      ...BASE,
      "src/features/events/api/paths.ts":
        'import { definePaths } from "@/api/paths";\nexport const paths = definePaths({ base: "/api/v1/events/", public: { base: "/api/v1/public/events/" } } as const);\n',
      "src/features/events/api/events.api.ts": [
        'import { apiClient, publicApiClient } from "@/api/client";',
        'import { paths } from "./paths";',
        "function qsOf(p: unknown): string {",
        "  const q = new URLSearchParams(String(p)).toString();",
        '  return q ? `?${q}` : "";',
        "}",
        "export const detail = async (id: string, authenticated = true) => {",
        "  const client = authenticated ? apiClient : publicApiClient;",
        "  const base = authenticated ? paths.base : paths.public.base;",
        "  const qs = qsOf(id);",
        "  await client.get(`${base}${id}/`);",
        "  return client.get(`${base}${qs}`);",
        "};",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/public/events/ | events",
      "/api/v1/public/events/{id}/ | events",
    ]);
    // `${qs}` can't be worked out, but every value qsOf returns is "" or starts with "?".
    expect(findings(root).problems).toEqual([]);
  });

  it("reports a part it can't work out at the end of the path, unless it is a query string", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        "function seg(p: unknown): string {",
        '  if (!p) return "";',
        "  return String(p);",
        "}",
        "function query(all: boolean): string {",
        "  const flags = [all].map((a) => {",
        "    return String(a);",
        "  });",
        '  if (flags.length) return "?all=1";',
        '  return "";',
        "}",
        "export const a = (id: string) => publicApiClient.get(`/api/v1/a/${seg(id)}`);",
        "export const b = (all: boolean) => publicApiClient.get(`/api/v1/b/${query(all)}`);",
        "export const c = (slug: string) => publicApiClient.get(`/api/v1/c/${slug}`);",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/a/ | x",
      "/api/v1/b/ | x",
      // A trailing parameter stays: it may be a path segment, as in badges/${muid}.
      "/api/v1/c/{slug} | x",
    ]);
    expect(findings(root).problems).toEqual([
      // Every value seg can return counts, and the returns of the function inside query don't.
      "src/features/x/api/x.api.ts:13: can't work out the endpoint of this call (`/api/v1/a/${seg(id)}` gives /api/v1/a/{*})",
    ]);
  });

  it("reads publicServerClient calls", () => {
    const root = tree({
      ...BASE,
      "src/app/api/auth/logout/route.ts": [
        'import { publicServerClient } from "@/api/server";',
        'export const POST = () => publicServerClient.post("/api/v1/auth/logout/", {});',
        "",
      ].join("\n"),
    });
    expect(findings(root)).toEqual({
      found: [
        {
          key: "/api/v1/auth/logout/ | app",
          at: "src/app/api/auth/logout/route.ts:2",
        },
      ],
      problems: [],
    });
  });

  it("reports a client exported again, bound and exported, or destructured", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/again.ts":
        'export { publicApiClient } from "@/api/client";\n',
      "src/features/x/api/renamed.ts": [
        'import { publicApiClient } from "@/api/client";',
        "export { publicApiClient as pc };",
        "",
      ].join("\n"),
      "src/features/x/api/bound.ts": [
        'import { publicServerClient } from "@/api/server";',
        "export const client = publicServerClient;",
        "",
      ].join("\n"),
      "src/features/x/api/split.ts": [
        'import * as clients from "@/api/client";',
        "const { publicApiClient: open } = clients;",
        'export const a = () => open.get("/api/v1/open/");',
        "",
      ].join("\n"),
    });
    const { found, problems } = findings(root);
    expect(found).toEqual([]);
    expect(problems.sort()).toEqual([
      "src/features/x/api/again.ts:1: publicApiClient is exported again: call it where it is imported",
      "src/features/x/api/bound.ts:2: client (bound to publicServerClient) is exported: its calls would be made where this script can't see them",
      "src/features/x/api/renamed.ts:2: publicApiClient is exported again: call it where it is imported",
      "src/features/x/api/split.ts:2: clients (src/api/client.ts) is used other than by name: import the client by name",
      "src/features/x/api/split.ts:2: publicApiClient is destructured: import it by name and call it",
    ]);
  });

  it("reads a client reached through a namespace import, and ignores its type", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import * as clients from "@/api/client";',
        'import type { publicApiClient } from "@/api/client";',
        "type Client = typeof publicApiClient;",
        'export const a = () => clients.publicApiClient.get("/api/v1/dot/");',
        'export const b = () => clients["publicApiClient"].get("/api/v1/brackets/");',
        'export const keep = { c: clients["publicApiClient"] };',
        "export const typed = (c: Client) => c;",
        "",
      ].join("\n"),
      "src/features/x/api/y.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        "export type C = typeof publicApiClient;",
        'export const y = () => publicApiClient.get("/api/v1/y/");',
        "",
      ].join("\n"),
    });
    const { found, problems } = findings(root);
    expect(found.map((f) => f.key).sort()).toEqual([
      "/api/v1/brackets/ | x",
      "/api/v1/dot/ | x",
      "/api/v1/y/ | x",
    ]);
    expect(problems).toEqual([
      "src/features/x/api/x.api.ts:6: publicApiClient is used other than by a direct call",
    ]);
  });

  it("reads an import placed after its use, and every file the build compiles", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/late.ts": [
        'export const a = () => publicApiClient.get("/api/v1/late/");',
        'export const b = () => open.get("/api/v1/late-alias/");',
        'import { publicApiClient } from "@/api/client";',
        'import { publicApiClient as open } from "@/api/client";',
        "",
      ].join("\n"),
      "src/features/x/api/legacy.js":
        'import { publicApiClient } from "@/api/client";\nexport const c = () => publicApiClient.get("/api/v1/js/");\n',
      "src/features/x/api/module.mts":
        'import { publicApiClient } from "@/api/client";\nexport const d = () => publicApiClient.get("/api/v1/mts/");\n',
      // An ESM-style import names the .ts file as .js.
      "src/features/x/api/esm.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { ESM } from "./esm-paths.js";',
        "export const e = () => publicApiClient.get(ESM);",
        "",
      ].join("\n"),
      "src/features/x/api/esm-paths.ts": 'export const ESM = "/api/v1/esm/";\n',
      "src/features/x/api/legacy.test.js":
        'import { publicApiClient } from "@/api/client";\npublicApiClient.get("/api/v1/test-only/");\n',
    });
    expect(keys(root)).toEqual([
      "/api/v1/esm/ | x",
      "/api/v1/js/ | x",
      "/api/v1/late-alias/ | x",
      "/api/v1/late/ | x",
      "/api/v1/mts/ | x",
    ]);
    expect(findings(root).problems).toEqual([]);
  });

  it("reads calls in the files that make the clients", () => {
    const root = tree({
      ...BASE,
      "src/api/server.ts": [
        "function make(_: boolean) { return {} as never; }",
        "export const serverApiClient = make(true);",
        "export const publicServerClient = make(false);",
        'export const inside = () => publicServerClient.get("/api/v1/inside/");',
        "",
      ].join("\n"),
    });
    expect(findings(root)).toEqual({
      found: [{ key: "/api/v1/inside/ | api", at: "src/api/server.ts:4" }],
      problems: [],
    });
  });

  it("reports a client module reached other than by name", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import * as api from "@/api/client";',
        'export const a = () => api[`publicApiClient`].get("/api/v1/template-key/");',
        'const k = "publicApiClient";',
        'export const b = () => api[k].get("/api/v1/variable-key/");',
        'const { ["publicApiClient"]: p } = api;',
        'export const c = () => p.get("/api/v1/computed/");',
        'export const d = async () => (await import("@/api/client")).publicApiClient;',
        'export const e = () => require("../../../api/server");',
        "export const f = (o: Record<string, unknown>) => o[k];",
        "",
      ].join("\n"),
      "src/features/x/api/again.ts": 'export * from "@/api/client";\n',
      "src/features/x/api/named.ts":
        'export * as clients from "@/api/server";\n',
    });
    const { found, problems } = findings(root);
    expect(found.map((f) => f.key)).toEqual(["/api/v1/template-key/ | x"]);
    expect(problems.sort()).toEqual([
      "src/features/x/api/again.ts:1: src/api/client.ts is exported again: import the client by name where it is called",
      "src/features/x/api/named.ts:1: src/api/server.ts is exported again: import the client by name where it is called",
      "src/features/x/api/x.api.ts:4: api (src/api/client.ts) is used other than by name: import the client by name",
      "src/features/x/api/x.api.ts:5: api (src/api/client.ts) is used other than by name: import the client by name",
      "src/features/x/api/x.api.ts:5: publicApiClient is destructured: import it by name and call it",
      "src/features/x/api/x.api.ts:7: publicApiClient is used other than by a direct call",
      "src/features/x/api/x.api.ts:7: src/api/client.ts is imported at run time: import the client by name",
      "src/features/x/api/x.api.ts:8: src/api/server.ts is imported at run time: import the client by name",
    ]);
  });

  it("takes the public branch only for the same condition, not one with the same text", () => {
    const root = tree({
      ...BASE,
      "src/features/events/api/events.api.ts": [
        'import { apiClient, publicApiClient } from "@/api/client";',
        "declare function isGuest(): boolean;",
        "const guest = Math.random() > 0.5;",
        "const client = guest ? publicApiClient : apiClient;",
        "// Another guest: this function's own parameter.",
        "export const a = (guest: boolean) =>",
        '  client.get(guest ? "/api/v1/public/a/" : "/api/v1/private/a/");',
        "export const b = () => {",
        "  const c = isGuest() ? publicApiClient : apiClient;",
        '  return c.get(isGuest() ? "/api/v1/public/b/" : "/api/v1/private/b/");',
        "};",
        "export const d = (guest: boolean) => {",
        "  const c = guest ? publicApiClient : apiClient;",
        "  guest = !guest;",
        '  return c.get(guest ? "/api/v1/public/d/" : "/api/v1/private/d/");',
        "};",
        "export const e = (guest: boolean) => {",
        "  const c = guest ? publicApiClient : apiClient;",
        '  return c.get(guest ? "/api/v1/public/e/" : "/api/v1/private/e/");',
        "};",
        "export const f = () => {",
        "  let on = Math.random() > 0.5;",
        "  const c = on ? publicApiClient : apiClient;",
        "  on = !on;",
        '  return c.get(on ? "/api/v1/public/f/" : "/api/v1/private/f/");',
        "};",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/private/a/ | events",
      "/api/v1/private/b/ | events",
      "/api/v1/private/d/ | events",
      "/api/v1/private/f/ | events",
      "/api/v1/public/a/ | events",
      "/api/v1/public/b/ | events",
      "/api/v1/public/d/ | events",
      "/api/v1/public/e/ | events", // the same guest, never reassigned
      "/api/v1/public/f/ | events",
    ]);
  });

  it("follows the key a frozen object ends with, never one a spread or computed key may replace, nor a plain object", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/paths.ts": [
        'import { definePaths } from "@/api/paths";',
        "declare const extra: Partial<{ spread: string }>;",
        "export const paths = definePaths({",
        '  twice: "/api/v1/first/",',
        '  twice: "/api/v1/second/",',
        "} as const);",
        "// A spread may hold any key, so every key before it is unknown.",
        'export const spread = definePaths({ spread: "/api/v1/before-spread/", ...extra });',
        'export const changed = definePaths({ x: "/api/v1/as-written/" });',
        'export const assigned = definePaths({ x: "/api/v1/as-written/" });',
        'export const nested = definePaths({ x: "/api/v1/nested/" });',
        'export const aliased = definePaths({ x: "/api/v1/as-written/" });',
        "declare const key: string;",
        'export const computed = definePaths({ x: "/api/v1/as-written/", [key]: "/api/v1/dashboard/secret/" });',
        "// Not frozen: any code may change it before the call.",
        'export const plain = { x: "/api/v1/as-written/" };',
        "",
      ].join("\n"),
      // Each of these throws when it runs: the objects are frozen.
      "src/features/x/api/elsewhere.ts": [
        'import { changed } from "./paths";',
        'import { assigned as renamed } from "./paths";',
        'changed.x = "/api/v1/dashboard/secret/";',
        'Object.assign(renamed, { x: "/api/v1/dashboard/secret/" });',
        'import { aliased } from "./paths";',
        "const alias = aliased;",
        'alias.x = "/api/v1/dashboard/secret/";',
        "",
      ].join("\n"),
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { paths, spread, changed, assigned, nested, aliased, computed, plain } from "./paths";',
        'const PATH = "/api/v1/module-const/";',
        "export const a = () => publicApiClient.get(paths.twice);",
        "export const b = () => publicApiClient.get(spread.spread);",
        "export const c = () => publicApiClient.get(changed.x);",
        "export const d = () => publicApiClient.get(assigned.x);",
        "export const e = () => publicApiClient.get(nested.x);",
        "export function f(on: boolean) {",
        "  if (on) {",
        '    var PATH = "/api/v1/dashboard/secret/";',
        "  }",
        "  return publicApiClient.get(PATH);",
        "}",
        "export const g = () => publicApiClient.get(aliased.x);",
        "export const h = () => publicApiClient.get(computed.x);",
        'import { changed as changedAgain } from "./paths";',
        "export const i = () => publicApiClient.get(changedAgain.x);",
        "export const j = () => publicApiClient.get(plain.x);",
        "",
      ].join("\n"),
    });
    const { found, problems } = findings(root);
    expect([...new Set(found.map((f) => f.key))].sort()).toEqual([
      "/api/v1/as-written/ | x",
      "/api/v1/nested/ | x",
      "/api/v1/second/ | x",
    ]);
    expect(
      found.filter((f) => f.key.startsWith("/api/v1/as-written/")).length,
    ).toBe(4);
    expect(problems.map((p) => p.split(":")[1])).toEqual([
      "5",
      "13",
      "16",
      "19",
    ]);
  });

  it("follows a client bound in a switch case into the cases after it", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        "export function a(step: number) {",
        "  switch (step) {",
        "    case 1:",
        "      const client = publicApiClient;",
        '      const second = "/api/v1/second-case/";',
        '      client.get("/api/v1/first-case/");',
        "    case 2:",
        "      return client.get(second);",
        "  }",
        "}",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/first-case/ | x",
      "/api/v1/second-case/ | x",
    ]);
    expect(findings(root).problems).toEqual([]);
  });

  it("follows the nearest declaration of a name, and never a loop or catch variable", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'const PATH = "/api/v1/outer/";',
        "export function a(items: string[]) {",
        "  for (const PATH of items) publicApiClient.get(PATH);",
        "}",
        "export function b() {",
        "  try {",
        "    throw new Error();",
        "  } catch (PATH) {",
        "    return publicApiClient.get(PATH);",
        "  }",
        "}",
        "export function c() {",
        "  {",
        '    const PATH = "/api/v1/inner/";',
        "    return publicApiClient.get(PATH);",
        "  }",
        "}",
        "export function d({ PATH }: { PATH: string }) {",
        "  return publicApiClient.get(PATH);",
        "}",
        "export const e = () => publicApiClient.get(PATH);",
        "export function f(q: string) {",
        "  function query(): string {",
        '    return q ? `?${q}` : "";',
        "  }",
        "  return publicApiClient.get(`/api/v1/nested/${query()}`);",
        "}",
        "",
      ].join("\n"),
    });
    const { found, problems } = findings(root);
    expect(found.map((f) => f.key).sort()).toEqual([
      "/api/v1/inner/ | x",
      "/api/v1/nested/ | x", // a function declared in a function is followed too
      "/api/v1/outer/ | x",
    ]);
    expect(problems).toHaveLength(3);
    expect(problems.map((p) => p.split(":")[1])).toEqual(["4", "10", "20"]);
  });

  it("follows `export *` and renamed re-exports", () => {
    const root = tree({
      ...BASE,
      "src/api/all.ts": 'export * from "./endpoints";\n',
      "src/api/renamed.ts":
        'export { endpoints as routes } from "./endpoints";\n',
      "src/features/x/api/x.api.ts": [
        'import { endpoints } from "@/api/all";',
        'import { routes } from "@/api/renamed";',
        'import { publicApiClient } from "@/api/client";',
        "export const ig = (id: string) => publicApiClient.get(endpoints.ig.detail(id));",
        "export const me = (m: string) => publicApiClient.get(routes.profile.public(m));",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/profile/{muid}/ | x", // the endpoint function's own parameter name
      "/api/v1/public/ig/{id}/ | x",
    ]);
    expect(findings(root).problems).toEqual([]);
  });

  it("never follows a let, which can be reassigned", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { apiClient, publicApiClient } from "@/api/client";',
        "export function a() {",
        '  let path = "/api/v1/a/";',
        '  path = "/api/v1/b/";',
        "  return publicApiClient.get(path);",
        "}",
        "export function b() {",
        "  let client = publicApiClient;",
        "  client = apiClient;",
        '  return client.get("/api/v1/c/");',
        "}",
        "",
      ].join("\n"),
    });
    const { found, problems } = findings(root);
    expect(found).toEqual([]);
    expect(problems).toEqual([
      "src/features/x/api/x.api.ts:8: publicApiClient is used other than by a direct call",
      "src/features/x/api/x.api.ts:5: can't work out the endpoint of this call (path): use a path from src/api/endpoints.ts or the feature's paths",
    ]);
  });

  it("never follows an exported let from another module", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/paths.ts":
        'export let BASE_PATH = "/api/v1/mutable/";\n',
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { BASE_PATH } from "./paths";',
        "export const a = () => publicApiClient.get(BASE_PATH);",
        "",
      ].join("\n"),
    });
    const { found, problems } = findings(root);
    expect(found).toEqual([]);
    expect(problems).toEqual([
      "src/features/x/api/x.api.ts:3: can't work out the endpoint of this call (BASE_PATH): use a path from src/api/endpoints.ts or the feature's paths",
    ]);
  });

  it("gives both paths of a conditional on another condition, without their query strings", () => {
    const root = tree({
      ...BASE,
      "src/features/ps/api/ps.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        "export async function feed(query: string, mine: boolean) {",
        '  const url = query ? `/api/v1/ps/?${query}` : "/api/v1/ps/";',
        "  await publicApiClient.get(url);",
        '  return publicApiClient.get(mine ? "/api/v1/ps/mine/" : "/api/v1/ps/all/");',
        "}",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/ps/ | ps",
      "/api/v1/ps/all/ | ps",
      "/api/v1/ps/mine/ | ps",
    ]);
    expect(findings(root).problems).toEqual([]);
  });

  it("reads a path joined with +", () => {
    const root = tree({
      ...BASE,
      "src/features/ps/api/ps.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        "const BASE = '/api/v1/ps/';",
        "export function one(id: string) {",
        '  return publicApiClient.get(BASE + id + "/comments/");',
        "}",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual(["/api/v1/ps/{id}/comments/ | ps"]);
    expect(findings(root).problems).toEqual([]);
  });

  it("reports a call whose endpoint it can't work out, and any other use of the client", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        "declare function pathFor(id: string): string;",
        "export const a = (id: string) => publicApiClient.get(pathFor(id));",
        "export const b = (id: string) => publicApiClient.get(`/api/v1/${pathFor(id)}/x/`);",
        "export const holder = { client: publicApiClient };",
        "export function c(fn: (c: unknown) => void) { fn(publicApiClient); }",
        "",
      ].join("\n"),
    });
    const { found, problems } = findings(root);
    expect(found).toEqual([]);
    expect(problems).toHaveLength(4);
    expect(problems[0]).toContain("src/features/x/api/x.api.ts:5");
    expect(problems.join("\n")).toContain("can't work out the endpoint");
  });

  it("reports a bound client used other than by a call", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { apiClient, publicApiClient } from "@/api/client";',
        "export function a(signedIn: boolean) {",
        "  const client = signedIn ? apiClient : publicApiClient;",
        '  client.get("/api/v1/ok/");',
        "  return client;",
        "}",
        "",
      ].join("\n"),
    });
    const { found, problems } = findings(root);
    expect(found.map((f) => f.key)).toEqual(["/api/v1/ok/ | x"]);
    expect(problems).toEqual([
      "src/features/x/api/x.api.ts:5: client (bound to publicApiClient) is used other than by a call",
    ]);
  });

  it("skips tests, comments, and apiClient calls", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.test.ts":
        'import { publicApiClient } from "@/api/client";\npublicApiClient.get("/api/v1/test/");\n',
      "src/features/x/api/x.api.ts":
        'import { apiClient } from "@/api/client";\n// publicApiClient.get("/api/v1/comment/");\napiClient.get("/api/v1/private/");\n',
    });
    expect(findings(root)).toEqual({ found: [], problems: [] });
  });

  it("binds a helper's arguments to its parameters, and reports a placeholder that may stand for any path", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { definePaths } from "@/api/paths";',
        'import { publicApiClient } from "@/api/client";',
        "const v1 = (path: string) => `/api/v1/${path}`;",
        "const institutes = (orgType: string) => `/api/v1/organisation/institutes/${orgType}/`;",
        'export const a = () => publicApiClient.get(v1("public/events/"));',
        'export const b = () => publicApiClient.get(institutes("college"));',
        "export const c = (kind: string) => publicApiClient.get(institutes(kind));",
        "export const publicGet = (path: string) => publicApiClient.get(`/api/v1/${path}`);",
        "export const d = (subPath: string) => publicApiClient.get(`/api/v1/public/${subPath}`);",
        "export const e = (id: string) => publicApiClient.get(v1(id));",
        'const withDefault = (kind = "school") => `/api/v1/organisation/institutes/${kind}/`;',
        "export const f = () => publicApiClient.get(withDefault());",
        "const moved = (path: string) => { path = path.trim(); return `/api/v1/public/${path}/`; };",
        'export const g = () => publicApiClient.get(moved("x"));',
        "export const h = (slug: string) => publicApiClient.get(`/api/v1/${slug}`);",
        "const two = (a: string, b: string) => `/api/v1/two/${a}/${b}/`;",
        'export const i = (xs: string[]) => publicApiClient.get(two(...xs, "lit"));',
        "const first = (o: { x: string }) => o.x;",
        'const fixedPaths = definePaths({ x: "/api/v1/first/" });',
        "export const j = () => publicApiClient.get(first(fixedPaths));",
        "const call = (fn: () => string) => fn();",
        'export const k = () => publicApiClient.get(call(() => "/api/v1/callback/"));',
        "export const l = (o: { t: string }) => publicApiClient.get(institutes(o.t));",
        "export const m = (path: string) => publicApiClient.get(institutes(path));",
        "export const n = (pathname: string) => publicApiClient.get(`/api/v1/public/${pathname}/`);",
        "export const o = (id: string) => publicApiClient.get(`/api/v1/public${id}/`);",
        "export const p = (version: string) => publicApiClient.get(`/api/${version}/public/`);",
        'export const q = () => publicApiClient.get("/api/v1/public/../dashboard/x/");',
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/callback/ | x",
      "/api/v1/first/ | x",
      "/api/v1/organisation/institutes/college/ | x",
      "/api/v1/organisation/institutes/school/ | x",
      // A caller's own variable gives the endpoint function's parameter name, so one key per endpoint.
      "/api/v1/organisation/institutes/{orgType}/ | x",
      "/api/v1/public/events/ | x",
      // Past a spread argument, no argument can be matched to its parameter.
      "/api/v1/two/{a}/{b}/ | x",
    ]);
    const problems = findings(root).problems;
    expect(problems.map((p) => p.split(":")[1])).toEqual([
      "8", // `/api/v1/${path}`: a wrapper whose path comes from its callers
      "9", // {subPath}
      "10", // v1(id): the placeholder right after the version is any path
      "14", // a parameter the function assigns to can't be followed
      "15", // {slug} right after the version
      "23", // an argument it can't work out stays one, not the helper's {orgType}
      "24", // a caller's {path} keeps its name, which says it holds a path
      "25", // {pathname}
      "26", // a placeholder glued to a written segment
      "27", // not /api/v<n>/
      "28", // ".."
    ]);
    expect(problems[5]).toContain("can't work out");
    expect(problems[6]).toContain("{path} may stand for any path");
    expect(problems[8]).toContain('the segment "public{id}"');
    expect(problems[10]).toContain('the segment ".."');
  });

  it("takes the public branch of a condition passed in as the argument of a path function", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/paths.ts": [
        'import { definePaths } from "@/api/paths";',
        "export const paths = definePaths({",
        '  list: (authenticated: boolean) => (authenticated ? "/api/v1/private/" : "/api/v1/public/list/"),',
        "});",
        "",
      ].join("\n"),
      "src/features/x/api/x.api.ts": [
        'import { apiClient, publicApiClient } from "@/api/client";',
        'import { paths } from "./paths";',
        "export const list = (authenticated = true) => {",
        "  const client = authenticated ? apiClient : publicApiClient;",
        "  return client.get(paths.list(authenticated));",
        "};",
        "export const other = (authenticated = true, guest = false) => {",
        "  const client = authenticated ? apiClient : publicApiClient;",
        "  return client.get(paths.list(guest));",
        "};",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/private/ | x", // from `other`: another condition gives both paths
      "/api/v1/public/list/ | x",
    ]);
    expect(findings(root).found.map((f) => f.key)).toEqual([
      "/api/v1/public/list/ | x",
      "/api/v1/private/ | x",
      "/api/v1/public/list/ | x",
    ]);
  });

  it("reports a client the script doesn't know, made in a client's file", () => {
    const made = (lines: string[]) =>
      findings(
        tree({ ...BASE, "src/api/client.ts": [...lines, ""].join("\n") }),
      )
        .problems.map((p) => Number(p.split(":")[1]))
        .sort((x, y) => x - y)
        .map(String);
    expect(
      made([
        "export const apiClient = make(true);",
        "export const publicApiClient = make(false);",
        "export const publicBlobClient = make(false);",
        "const holder = { c: make(false) };",
        "export function make(authenticated: boolean) { return { authenticated }; }",
      ]),
    ).toEqual(["3", "4", "5"]);
    // Any way out of the file, or any other use of the function, could make another client.
    expect(
      made([
        "function make(authenticated: boolean) { return { authenticated }; }",
        "export const apiClient = make(true);",
        "export const publicApiClient = make(false);",
        "export { make };",
        "export { make as build };",
        "export default make;",
        "const again = make;",
        "[make].forEach((m) => m(false));",
        "export const wrapped = (() => make(false))();",
        "type Made = ReturnType<typeof make>;",
      ]),
    ).toEqual(["4", "5", "6", "7", "8", "9"]);
    // A function from another file, or one inside a block, could be called from anywhere.
    expect(
      made([
        'import { make } from "./factory";',
        "export const apiClient = make(true);",
        "export const publicApiClient = make(false);",
      ]),
    ).toEqual(["1", "2", "3"]);
    expect(
      made([
        "export const apiClient = (() => { function make(a: boolean) { return { a }; } return make(true); })();",
        "export const publicApiClient = {} as never;",
      ]),
    ).toEqual(["1", "2"]);
    // Another function of the same name, inside a block, is reported where it is declared.
    expect(
      made([
        "function make(authenticated: boolean) { return { authenticated }; }",
        "export const apiClient = make(true);",
        "export const publicApiClient = make(false);",
        "export function other() {",
        "  function make(a: boolean) { return { a }; }",
        "  return 0;",
        "}",
      ]),
    ).toEqual(["5"]);
  });

  it("reads a module's own export, or a named re-export, before one `export *` gives", () => {
    const root = tree({
      ...BASE,
      "src/api/generated.ts":
        'import { definePaths } from "./paths";\nexport const paths = definePaths({ x: "/api/v1/generated/x/" });\n',
      "src/api/override.ts":
        'import { definePaths } from "./paths";\nexport const paths = definePaths({ x: "/api/v1/override/x/" });\n',
      "src/api/a.ts":
        'import { definePaths } from "./paths";\nexport * from "./generated";\nexport const paths = definePaths({ x: "/api/v1/local/x/" });\n',
      "src/api/b.ts":
        'export * from "./generated";\nexport { paths } from "./override";\n',
      "src/api/c.ts":
        'import { definePaths } from "./paths";\nexport * from "./generated";\nexport let paths = definePaths({ x: "/api/v1/let/x/" });\n',
      "src/api/withdefault.ts":
        'import { definePaths } from "./paths";\nexport default definePaths({ x: "/api/v1/default/x/" });\n',
      "src/api/star.ts":
        'export * from "./withdefault";\nexport * as all from "./override";\n',
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { paths as a } from "@/api/a";',
        'import { paths as b } from "@/api/b";',
        'import { paths as c } from "@/api/c";',
        "export const one = () => publicApiClient.get(a.x);",
        "export const two = () => publicApiClient.get(b.x);",
        "export const three = () => publicApiClient.get(c.x);",
        'import { all } from "@/api/star";',
        'import starDefault from "@/api/star";',
        'import direct from "@/api/withdefault";',
        "export const four = () => publicApiClient.get(all.paths.x);",
        "export const five = () => publicApiClient.get(starDefault.x);",
        "export const six = () => publicApiClient.get(direct.x);",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/default/x/ | x",
      "/api/v1/local/x/ | x",
      "/api/v1/override/x/ | x",
    ]);
    // c's own `export let` hides the generated const, and a let can't be followed; `export *`
    // never passes on a default export.
    expect(findings(root).problems.map((p) => p.split(":")[1])).toEqual([
      "7",
      "12",
    ]);
  });

  it("follows an object definePaths froze however it is reached, and never any other object", () => {
    const frozen = (name: string, path: string) =>
      `import { definePaths } from "@/api/paths";\nexport const ${name} = definePaths({ x: "${path}" });\n`;
    const root = tree({
      ...BASE,
      "src/features/x/api/p1.ts": frozen("p1", "/api/v1/p1/"),
      "src/features/x/api/p2.ts": frozen("p2", "/api/v1/p2/"),
      "src/features/x/api/p3.ts": frozen("p3", "/api/v1/p3/"),
      "src/features/x/api/p5.ts":
        'import { definePaths } from "@/api/paths";\nconst p5 = definePaths({ x: "/api/v1/p5/" });\nexport default p5;\n',
      "src/features/x/api/p6.ts": `${frozen("p6", "/api/v1/p6/")}export const alias6 = p6;\n`,
      "src/features/x/api/p7.ts":
        'import { definePaths } from "@/api/paths";\nexport const p7 = definePaths({ x: "/api/v1/p7/", set(v: string) { this.x = v; } });\n',
      "src/features/x/api/routes.ts": 'export { p2 as routes } from "./p2";\n',
      // Writes through any name throw at run time, so none of them changes a path.
      "src/features/x/api/change.ts": [
        'import { p1 } from "./p1";',
        'import * as P3 from "./p3";',
        'import p5 from "./p5";',
        'import { alias6, p6 } from "./p6";',
        'p1.x = "/api/v1/secret/";',
        'P3.p3.x = "/api/v1/secret/";',
        'p5.x = "/api/v1/secret/";',
        'alias6.x = "/api/v1/secret/";',
        'Object.assign(p6, { x: "/api/v1/secret/" });',
        "",
      ].join("\n"),
      "src/features/x/api/plain.ts": [
        'import { definePaths } from "@/api/paths";',
        'export const plain = { x: "/api/v1/plain/" };',
        'export const native = Object.freeze({ x: "/api/v1/native/" });',
        'const raw = { x: "/api/v1/raw/" };',
        "export const later = definePaths(raw);",
        'export const getter = definePaths({ get x() { return "/api/v1/getter/"; } });',
        "export const spread = definePaths({ ...plain });",
        "",
      ].join("\n"),
      "src/features/x/api/fake.ts": [
        "export function definePaths<T>(paths: T): T { return paths; }",
        'export const fake = definePaths({ x: "/api/v1/fake/" });',
        'import { keep } from "@/api/paths";',
        'export const kept = keep({ x: "/api/v1/kept/" });',
        "",
      ].join("\n"),
      "src/api/paths.ts": [
        "export function definePaths<T extends object>(paths: T): T { return paths; }",
        "export function keep<T extends object>(paths: T): T { return paths; }",
        "",
      ].join("\n"),
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { p1 } from "./p1";',
        'import { routes } from "./routes";',
        'import * as P3 from "./p3";',
        'import p5 from "./p5";',
        'import { alias6 } from "./p6";',
        'import { p7 } from "./p7";',
        'import { fake, kept } from "./fake";',
        'import { getter, later, native, plain, spread } from "./plain";',
        "const alias = p1;",
        "export const a = () => publicApiClient.get(alias.x);",
        "export const b = () => publicApiClient.get(routes.x);",
        "export const c = () => publicApiClient.get(P3.p3.x);",
        "export const d = () => publicApiClient.get(p5.x);",
        "export const e = () => publicApiClient.get(alias6.x);",
        "export const f = () => publicApiClient.get(p7.x);",
        "export const g = () => publicApiClient.get(plain.x);",
        "export const h = () => publicApiClient.get(native.x);",
        "export const i = () => publicApiClient.get(later.x);",
        "export const j = () => publicApiClient.get(getter.x);",
        "export const k = () => publicApiClient.get(spread.x);",
        "export const l = () => publicApiClient.get(fake.x);",
        "export const m = () => publicApiClient.get(kept.x);",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/p1/ | x",
      "/api/v1/p2/ | x",
      "/api/v1/p3/ | x",
      "/api/v1/p5/ | x",
      "/api/v1/p6/ | x",
      "/api/v1/p7/ | x",
    ]);
    expect(findings(root).problems.map((p) => p.split(":")[1])).toEqual([
      "17", // a plain object
      "18", // Object.freeze can be shadowed, and freezes one level only
      "19", // frozen only once definePaths runs; it may change before then
      "20", // a getter may give another path each time
      "21", // a spread of a plain object
      "22", // a function of the same name from elsewhere
      "23", // another function in src/api/paths.ts
    ]);
    // definePaths assigned in its own file is no longer the one that freezes.
    const assigned = tree({
      ...BASE,
      "src/api/paths.ts":
        "export function definePaths<T extends object>(paths: T): T { return paths; }\ndefinePaths = (p) => p;\n",
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { definePaths } from "@/api/paths";',
        'const p = definePaths({ x: "/api/v1/x/" });',
        "export const a = () => publicApiClient.get(p.x);",
        "",
      ].join("\n"),
    });
    expect(findings(assigned).problems.map((p) => p.split(":")[1])).toContain(
      "4",
    );
  });

  it("takes the public branch only for a condition that can't change in between", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/flags.ts":
        "export let guest = false;\nexport const fixedGuest = false;\nexport function flip() { guest = !guest; }\n",
      "src/features/x/api/x.api.ts": [
        'import { apiClient, publicApiClient } from "@/api/client";',
        'import { guest, fixedGuest } from "./flags";',
        "export const a = (opts: { guest: boolean }) => {",
        "  const client = opts.guest ? publicApiClient : apiClient;",
        "  opts.guest = !opts.guest;",
        '  return client.get(opts.guest ? "/api/v1/a-public/" : "/api/v1/a-private/");',
        "};",
        "export const b = () => {",
        "  const client = guest ? publicApiClient : apiClient;",
        '  return client.get(guest ? "/api/v1/b-public/" : "/api/v1/b-private/");',
        "};",
        "export const c = (flags: boolean[], on: boolean) => {",
        "  const client = on ? publicApiClient : apiClient;",
        "  for (on of flags) break;",
        '  return client.get(on ? "/api/v1/c-public/" : "/api/v1/c-private/");',
        "};",
        "export const d = () => {",
        "  const client = online ? publicApiClient : apiClient;",
        '  return client.get(online ? "/api/v1/d-public/" : "/api/v1/d-private/");',
        "};",
        "export const e = () => {",
        "  const client = fixedGuest ? publicApiClient : apiClient;",
        '  return client.get(fixedGuest ? "/api/v1/e-public/" : "/api/v1/e-private/");',
        "};",
        "",
      ].join("\n"),
      // TypeScript refuses an assignment to a function (TS2630); JavaScript allows it.
      "src/features/x/api/y.api.js": [
        'import { apiClient, publicApiClient } from "@/api/client";',
        "function check() { return true; }",
        "export const f = () => {",
        "  const client = check ? publicApiClient : apiClient;",
        '  return client.get(check ? "/api/v1/f-public/" : "/api/v1/f-private/");',
        "};",
        "export const g = () => { check = () => false; };",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/a-private/ | x", // a property read
      "/api/v1/a-public/ | x",
      "/api/v1/b-private/ | x", // an imported let
      "/api/v1/b-public/ | x",
      "/api/v1/c-private/ | x", // assigned by for-of
      "/api/v1/c-public/ | x",
      "/api/v1/d-private/ | x", // a global
      "/api/v1/d-public/ | x",
      "/api/v1/e-public/ | x", // an imported const: the same condition
      "/api/v1/f-private/ | x", // a function name assigned in its file
      "/api/v1/f-public/ | x",
    ]);
    expect(findings(root).problems).toEqual([]);
  });

  it("scans config/, and reports a run-time import whose path is built and may name a client's file", () => {
    const root = tree({
      ...BASE,
      "config/env.ts": [
        'import { publicApiClient } from "@/api/client";',
        'export const ping = () => publicApiClient.get("/api/v1/config/ping/");',
        "",
      ].join("\n"),
      "config/paths.ts":
        'import { definePaths } from "@/api/paths";\nexport const configPaths = definePaths({ a: "/api/v1/from-config/" });\n',
      "src/features/x/api/x.api.ts": [
        "export const load = async (m: string) => (await import(`@/api/${m}`))[m];",
        "export const other = async (m: string) => import(`@/features/${m}/index`);",
        "export const any = async (m: string) => import(m);",
        "export const up = async (m: string) => import(`../../../api/${m}`);",
        "export const dotted = async (m: string) => import(`@/features/../api/${m}`);",
        'import { publicApiClient } from "@/api/client";',
        'import { configPaths } from "config/paths";',
        "export const fromConfig = () => publicApiClient.get(configPaths.a);",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/config/ping/ | config",
      "/api/v1/from-config/ | x",
    ]);
    expect(findings(root).problems.map((p) => p.split(":")[1])).toEqual([
      "1",
      "3",
      "4",
      "5", // `@/features/../api/` is src/api/
    ]);
  });

  it("reads an import whose path has ./ or ../ in it", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient as a } from "@/api/./client";',
        'import { publicApiClient as b } from "@/features/../api/client";',
        'import { endpoints } from "@/api/../api";',
        'export const one = () => a.get("/api/v1/one/");',
        "export const two = (id: string) => b.get(endpoints.ig.detail(id));",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/one/ | x",
      "/api/v1/public/ig/{id}/ | x",
    ]);
    expect(findings(root).problems).toEqual([]);
  });

  it("reads an ESM-style import as TypeScript does: x.ts or x.tsx before x.js", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/paths.ts":
        'import { definePaths } from "@/api/paths";\nexport const paths = definePaths({ a: "/api/v1/from-ts/" });\n',
      "src/features/x/api/paths.js":
        'import { definePaths } from "@/api/paths";\nexport const paths = definePaths({ a: "/api/v1/from-js/" });\n',
      "src/features/x/api/view.tsx":
        'import { definePaths } from "@/api/paths";\nexport const view = definePaths({ b: "/api/v1/from-tsx/" });\n',
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { paths } from "./paths.js";',
        'import { view } from "./view.js";',
        "export const a = () => publicApiClient.get(paths.a);",
        "export const b = () => publicApiClient.get(view.b);",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/from-ts/ | x",
      "/api/v1/from-tsx/ | x",
    ]);
    // The build may pick paths.js where TypeScript picks paths.ts, so the pair is a problem.
    expect(findings(root).problems).toEqual([
      "src/features/x/api/paths.js, src/features/x/api/paths.ts: one import can name any of these files; rename all but one",
    ]);
  });

  it("follows the nearest declaration over a parameter, and a var hoisted in a class static block", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'const id = "/api/v1/module-id/";',
        "const base = `${id}`;",
        "const make = (id: string) => {",
        '  { const id = "/api/v1/block-id/"; return id; }',
        "};",
        "const viaModule = (id: string) => base;",
        'export const a = () => publicApiClient.get(make("x"));',
        'export const b = () => publicApiClient.get(viaModule("y"));',
        'const PATH = "/api/v1/outer/";',
        "class K {",
        '  static { if (K) { var PATH = "/api/v1/inner/"; } publicApiClient.get(PATH); }',
        "}",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/block-id/ | x",
      "/api/v1/module-id/ | x",
    ]);
    expect(findings(root).problems.map((p) => p.split(":")[1])).toEqual(["12"]);
  });

  it("never follows a function or class expression's own name, a function whose name is assigned, or __proto__; and skips a `this` parameter", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/y.ts": [
        "export function mk2(id: string) { return `/api/v1/public/y/${id}/`; }",
        "export function swap(f: typeof mk2) { mk2 = f; }",
        "function mk3(id: string) { return `/api/v1/public/y3/${id}/`; }",
        "export function swap3(f: typeof mk3) { mk3 = f; }",
        "export { mk3 };",
        "",
      ].join("\n"),
      "src/features/x/api/paths.ts": [
        'import { definePaths } from "@/api/paths";',
        'export const protoPaths = definePaths({ __proto__: { list: "/api/v1/secret/" } } as never);',
        "",
      ].join("\n"),
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { endpoints } from "@/api/endpoints";',
        'import { mk2, mk3 } from "./y";',
        'import { protoPaths } from "./paths";',
        "export const a = function endpoints() { return publicApiClient.get(endpoints.ig.list()); };",
        "export const K = class endpoints { static load() { return publicApiClient.get(endpoints.ig.list()); } };",
        "function mk(id: string) { return `/api/v1/public/mk/${id}/`; }",
        "export function override(f: typeof mk) { mk = f; }",
        "export const c = (id: string) => publicApiClient.get(mk(id));",
        "export const d = (id: string) => publicApiClient.get(mk2(id));",
        "const item = function (this: void, kind: string, id: string) { return `/api/v1/public/items/${kind}/${id}/`; };",
        'export const e = () => publicApiClient.get(item("k", "n"));',
        "function ok(id: string) { return `/api/v1/public/ok/${id}/`; }",
        "export const f = (id: string) => publicApiClient.get(ok(id));",
        "export const g = () => publicApiClient.get(protoPaths.__proto__.list);",
        'export const h = () => publicApiClient.get(endpoints.ig.detail("1"));',
        "export const i = (id: string) => publicApiClient.get(mk3(id));",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/public/ig/1/ | x",
      "/api/v1/public/items/k/n/ | x",
      "/api/v1/public/ok/{id}/ | x",
    ]);
    expect(
      findings(root)
        .problems.map((p) => Number(p.split(":")[1]))
        .sort((x, y) => x - y),
    ).toEqual([5, 6, 9, 10, 15, 17]);
  });

  it("reads seg() from src/api/paths.ts as its value, encoded, and no other function of that name", () => {
    const root = tree({
      ...BASE,
      "src/api/paths.ts": [
        "export function definePaths<T extends object>(paths: T): T { return paths; }",
        "export function seg(value: string | number): string { return encodeURIComponent(String(value)); }",
        "",
      ].join("\n"),
      "src/features/x/api/paths.ts": [
        'import { definePaths, seg } from "@/api/paths";',
        "export const xPaths = definePaths({",
        "  item: (id: string) => `/api/v1/public/x/${seg(id)}/`,",
        '  named: () => `/api/v1/public/x/${seg("a b")}/`,',
        "} as const);",
        "",
      ].join("\n"),
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { xPaths } from "./paths";',
        "function seg(value: string) { return encodeURIComponent(value); }",
        "export const a = (id: string) => publicApiClient.get(xPaths.item(id));",
        "export const b = () => publicApiClient.get(xPaths.named());",
        "export const c = (id: string) => publicApiClient.get(`/api/v1/public/y/${seg(id)}/`);",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual(["/api/v1/public/x/{id}/ | x"]);
    const problems = findings(root).problems;
    // Line 5: the encoded literal is read as a%20b, which isn't a written-out name. Line 6: a
    // function named seg declared elsewhere is followed like any other, and its
    // encodeURIComponent can't be worked out.
    expect(problems.map((p) => Number(p.split(":")[1]))).toEqual([5, 6]);
    expect(problems[0]).toContain("/api/v1/public/x/a%20b/");
  });

  it("counts the undefined a helper returns when it can reach its end", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'function maybe(on: boolean) { if (on) return "public/events/"; }',
        'function both(on: boolean) { if (on) { return "public/a/"; } else { return "public/b/"; } }',
        'function picked(k: string) { switch (k) { case "a": case "c": return "public/c/"; default: throw new Error(k); } }',
        'function broken(k: string) { switch (k) { case "a": break; default: return "public/d/"; } }',
        'function tried() { try { return "public/t/"; } catch { return "public/u/"; } }',
        'function caught() { try { return "public/v/"; } catch { console.log("x"); } }',
        'function looped() { for (;;) { return "public/w/"; } }',
        'function labelled(on: boolean) { out: { if (on) break out; return "public/l/"; } }',
        'function inQuery(on: boolean) { if (on) return "1"; }',
        'function noDefault(k: string) { switch (k) { case "a": return "public/n/"; } }',
        'function fin() { try { console.log("x"); } finally { return "public/f/"; } }',
        'function inner(k: string) { switch (k) { default: for (;;) { break; } return "public/i/"; } }',
        'function halfIf(on: boolean) { if (on) { console.log("x"); } else { return "public/h/"; } }',
        'function lastFalls(k: string) { switch (k) { case "a": return "public/s/"; default: console.log(k); } }',
        "export const a = (on: boolean) => publicApiClient.get(`/api/v1/${maybe(on)}`);",
        "export const b = (on: boolean) => publicApiClient.get(`/api/v1/${both(on)}`);",
        "export const c = (k: string) => publicApiClient.get(`/api/v1/${picked(k)}`);",
        "export const d = (k: string) => publicApiClient.get(`/api/v1/${broken(k)}`);",
        "export const e = () => publicApiClient.get(`/api/v1/${tried()}`);",
        "export const f = () => publicApiClient.get(`/api/v1/${caught()}`);",
        "export const g = () => publicApiClient.get(`/api/v1/${looped()}`);",
        "export const h = (on: boolean) => publicApiClient.get(`/api/v1/${labelled(on)}`);",
        "export const i = (on: boolean) => publicApiClient.get(`/api/v1/public/q/?x=${inQuery(on)}`);",
        "export const j = (k: string) => publicApiClient.get(`/api/v1/${noDefault(k)}`);",
        "export const k = () => publicApiClient.get(`/api/v1/${fin()}`);",
        "export const m = (k: string) => publicApiClient.get(`/api/v1/${inner(k)}`);",
        "export const n = (on: boolean) => publicApiClient.get(`/api/v1/${halfIf(on)}`);",
        "export const o = (k: string) => publicApiClient.get(`/api/v1/${lastFalls(k)}`);",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual([
      "/api/v1/public/a/ | x",
      "/api/v1/public/b/ | x",
      "/api/v1/public/c/ | x",
      "/api/v1/public/d/ | x",
      "/api/v1/public/events/ | x",
      "/api/v1/public/f/ | x",
      "/api/v1/public/h/ | x",
      "/api/v1/public/i/ | x",
      "/api/v1/public/l/ | x",
      "/api/v1/public/n/ | x",
      "/api/v1/public/q/ | x",
      "/api/v1/public/s/ | x",
      "/api/v1/public/t/ | x",
      "/api/v1/public/u/ | x",
      "/api/v1/public/v/ | x",
      "/api/v1/public/w/ | x",
      "/api/v1/undefined | x",
    ]);
    const undefinedFrom = findings(root)
      .found.filter((f) => f.key.startsWith("/api/v1/undefined"))
      .map((f) => Number(f.at.split(":")[1]))
      .sort((x, y) => x - y);
    expect(undefinedFrom).toEqual([16, 19, 21, 22, 23, 25, 28, 29]);
  });

  it("works out a long query string, many paths and a cycle of `export *` quickly", () => {
    const flags = Array.from({ length: 30 }, (_, i) => `f${i}`);
    const query = flags.map((f) => `\${${f} ? "&${f}=1" : ""}`).join("");
    const parts = flags.map((f) => `\${${f} ? "a/" : "b/"}`).join("");
    const ring = Array.from({ length: 30 }, (_, i) => [
      `src/api/ring/m${i}.ts`,
      `export * from "./m${(i + 1) % 30}";\nexport * from "./m${(i + 2) % 30}";\n`,
    ]);
    const root = tree({
      ...BASE,
      ...Object.fromEntries(ring),
      "src/api/loop/zero.ts":
        'export * from "./one";\nexport * from "./two";\n',
      "src/api/loop/one.ts": 'export * from "./zero";\n',
      "src/api/loop/two.ts":
        'import { definePaths } from "@/api/paths";\nexport const loopPaths = definePaths({ x: "/api/v1/loop/" });\n',
      "src/features/x/api/y.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { loopPaths as viaZero } from "@/api/loop/zero";',
        'import { loopPaths as viaOne } from "@/api/loop/one";',
        "export const zero = () => publicApiClient.get(viaZero.x);",
        "export const one = () => publicApiClient.get(viaOne.x);",
        "",
      ].join("\n"),
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'import { missing } from "@/api/ring/m0";',
        `export const q = (${flags.join(", ")}: boolean) => publicApiClient.get(\`/api/v1/q/?x=1${query}\`);`,
        `export const p = (${flags.join(", ")}: boolean) => publicApiClient.get(\`/api/v1/p/${parts}\`);`,
        "export const r = () => publicApiClient.get(missing.x);",
        "",
      ].join("\n"),
    });
    const started = Date.now();
    const scan = findings(root);
    expect(Date.now() - started).toBeLessThan(3000);
    expect([...new Set(scan.found.map((f) => f.key))].sort()).toEqual([
      "/api/v1/loop/ | x", // through either module of a cycle of `export *`
      "/api/v1/q/ | x",
    ]);
    expect(
      scan.found.filter((f) => f.key.startsWith("/api/v1/loop/")),
    ).toHaveLength(2);
    // 2^30 paths can't be listed; the name no module exports can't be followed.
    expect(
      scan.problems.map((p) => p.split(":").slice(0, 2).join(":")),
    ).toEqual([
      "src/features/x/api/x.api.ts:4",
      "src/features/x/api/x.api.ts:5",
    ]);
  });

  it("reads a client in a typeof type, a pick in parentheses, a query string after +, and frozen paths", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { apiClient, publicApiClient } from "@/api/client";',
        'import * as api from "@/api/client";',
        'import { definePaths } from "@/api/paths";',
        "type Get = typeof publicApiClient.get;",
        "type Pub = typeof api.publicApiClient;",
        'const paths = definePaths({ list: "/api/v1/frozen/" });',
        "export const a = (g: boolean, q: URLSearchParams) => {",
        "  const client = (g ? publicApiClient : apiClient);",
        "  type C = typeof client.get;",
        '  return client.get("/api/v1/plus/?" + q.toString());',
        "};",
        "export const b = () => publicApiClient.get(paths.list);",
        "",
      ].join("\n"),
    });
    expect(keys(root)).toEqual(["/api/v1/frozen/ | x", "/api/v1/plus/ | x"]);
    expect(findings(root).problems).toEqual([]);
  });

  it("names the part after + it can't work out", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.api.ts": [
        'import { publicApiClient } from "@/api/client";',
        'export const a = (q: URLSearchParams) => publicApiClient.get("/api/v1/x/" + q.toString());',
        "",
      ].join("\n"),
    });
    expect(findings(root).problems).toEqual([
      'src/features/x/api/x.api.ts:2: can\'t work out the endpoint of this call ("/api/v1/x/" + q.toString() gives /api/v1/x/{*})',
    ]);
  });
});

describe("normalizePath", () => {
  it.each([
    ["/api/v1/a/?x=1", "/api/v1/a/"],
    ["/api/v1/a/{*}", "/api/v1/a/{*}"],
    ["/api/v1/a/{slug}", "/api/v1/a/{slug}"],
    ["/api/v1/a/{id}/", "/api/v1/a/{id}/"],
    ["/api/v1/a/{id}/?{*}", "/api/v1/a/{id}/"],
  ])("%s → %s", (path, expected) => {
    expect(normalizePath(path)).toBe(expected);
  });
});

describe("run", () => {
  const CODE = {
    ...BASE,
    "src/features/ig/api/ig.api.ts": [
      'import { endpoints } from "@/api";',
      'import { publicApiClient } from "@/api/client";',
      "export const list = () => publicApiClient.get(endpoints.ig.list());",
      "",
    ].join("\n"),
  };
  const HEADER = "# public calls\n";
  const IG = "/api/v1/ig/list/ | ig | The public interest group directory";
  const SIGNED_OUT_LINE =
    "/api/v1/register/colleges/ | auth | signed-out apiClient: the sign-up form lists colleges";

  function check(list: string | null, args: string[] = []) {
    const root = tree(list === null ? CODE : { ...CODE, [LIST]: list });
    const errors: string[] = [];
    const code = run(args, { root, error: (l) => errors.push(l) });
    return { code, errors, root };
  }

  it("passes when every call is listed, and doesn't check the lines added by hand", () => {
    const rawFetch = `/api/v1/auth/get-access-token/ | api | ${RAW_FETCH}: renews the session`;
    const { code, errors } = check(
      `${HEADER}${rawFetch}\n${IG}\n${SIGNED_OUT_LINE}\n`,
    );
    expect(errors).toEqual([
      "Public calls OK: 1 endpoints called without a session, all listed; 2 lines added by hand not checked.",
    ]);
    expect(code).toBe(0);
  });

  it("fails on a call that isn't listed", () => {
    const { code, errors } = check(HEADER);
    expect(code).toBe(1);
    expect(errors[0]).toContain(
      "Call without a session, not in the list: /api/v1/ig/list/ | ig",
    );
  });

  it("fails on a listed endpoint no longer called, and --update removes it", () => {
    const stale = "/api/v1/gone/ | ig | Was public";
    const { code, errors, root } = check(`${HEADER}${stale}\n${IG}\n`);
    expect(code).toBe(1);
    expect(errors).toContain(
      `Listed endpoint is no longer called without a session, remove it: ${stale}`,
    );

    const errs: string[] = [];
    expect(run(["--update"], { root, error: (l) => errs.push(l) })).toBe(0);
    expect(readFileSync(join(root, LIST), "utf8")).toBe(`${HEADER}${IG}\n`);
  });

  it("never adds a line with --update: a new endpoint needs its reason by hand", () => {
    const { code, root } = check(HEADER, ["--update"]);
    expect(code).toBe(1);
    expect(readFileSync(join(root, LIST), "utf8")).toBe(HEADER);
  });

  it("fails on a line without a reason, and on an unsorted list", () => {
    const noReason = check(`${HEADER}/api/v1/ig/list/ | ig\n`);
    expect(noReason.code).toBe(1);
    expect(noReason.errors.join("\n")).toContain("Line needs");

    const unsorted = check(
      `${HEADER}${IG}\n/api/v1/a/ | auth | ${"signed-out apiClient: x"}\n`,
    );
    expect(unsorted.code).toBe(1);
    expect(unsorted.errors).toContain(
      `${LIST} is not sorted (plain code-unit order).`,
    );
  });

  it("fails when the list is missing", () => {
    const { code, errors } = check(null);
    expect(code).toBe(1);
    expect(errors[0]).toContain("Public-call list not found");
  });

  it("fails on a call it can't check", () => {
    const root = tree({
      ...CODE,
      [LIST]: `${HEADER}${IG}\n`,
      "src/features/x/x.ts":
        'import { publicApiClient } from "@/api/client";\nexport const c = { publicApiClient };\n',
    });
    const errors: string[] = [];
    expect(run([], { root, error: (l) => errors.push(l) })).toBe(1);
    expect(errors).toContain(
      "src/features/x/x.ts:2: publicApiClient is used other than by a direct call",
    );
  });
});
