// biome-ignore-all lint/suspicious/noTemplateCurlyInString: the fixtures are source code with template literals in it
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  findings,
  LIST,
  normalizePath,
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

const BASE = {
  "src/api/client.ts":
    "export const apiClient = make(true);\nexport const publicApiClient = make(false);\n",
  "src/api/server.ts":
    "export const serverClient = make(true);\nexport const publicServerClient = make(false);\n",
  "src/api/endpoints.ts": [
    "const PROFILE = '/api/v1/profile/';",
    "export const endpoints = {",
    "  ig: {",
    '    list: (orderBy?: string) => orderBy ? `/api/v1/ig/list/?order_by=${orderBy}` : "/api/v1/ig/list/",',
    "    detail: (id: string) => `/api/v1/public/ig/${id}/`,",
    "  },",
    "  profile: { public: (muid: string) => `${PROFILE}${muid}/` },",
    "} as const;",
    "",
  ].join("\n"),
  "src/api/index.ts": 'export { endpoints } from "./endpoints";\n',
};

function keys(root: string): string[] {
  return [...new Set(findings(root).found.map((f) => f.key))].sort();
}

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
        'export const paths = { base: "/api/v1/events/", public: { base: "/api/v1/public/events/" } } as const;\n',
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

  it("reads publicServerClient calls, and skips the files that make the clients", () => {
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
        "export const serverClient = make(true);",
        "export const publicServerClient = make(false);",
        'export const inside = () => publicServerClient.get("/api/v1/inside/");',
        "",
      ].join("\n"),
    });
    expect(findings(root)).toEqual({
      found: [{ key: "/api/v1/inside/ | api", at: "src/api/server.ts:3" }],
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

  it("follows the key an object ends with, and nothing a spread or a later change may replace", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/paths.ts": [
        "declare const extra: Partial<{ spread: string }>;",
        "export const paths = {",
        '  twice: "/api/v1/first/",',
        '  twice: "/api/v1/second/",',
        "} as const;",
        "// A spread may hold any key, so every key before it is unknown.",
        'export const spread = { spread: "/api/v1/before-spread/", ...extra };',
        'export const changed = { x: "/api/v1/as-written/" };',
        'export const assigned = { x: "/api/v1/as-written/" };',
        'export const nested = { x: "/api/v1/nested/" };',
        'export const aliased = { x: "/api/v1/as-written/" };',
        "declare const key: string;",
        'export const computed = { x: "/api/v1/as-written/", [key]: "/api/v1/dashboard/secret/" };',
        "",
      ].join("\n"),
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
        'import { paths, spread, changed, assigned, nested, aliased, computed } from "./paths";',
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
        "",
      ].join("\n"),
    });
    const { found, problems } = findings(root);
    expect(found.map((f) => f.key).sort()).toEqual([
      "/api/v1/nested/ | x",
      "/api/v1/second/ | x",
    ]);
    expect(problems.map((p) => p.split(":")[1])).toEqual([
      "5",
      "6",
      "7",
      "13",
      "15",
      "16",
      "18",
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

  it("skips tests, the client itself, and apiClient calls", () => {
    const root = tree({
      ...BASE,
      "src/features/x/api/x.test.ts":
        'import { publicApiClient } from "@/api/client";\npublicApiClient.get("/api/v1/test/");\n',
      "src/features/x/api/x.api.ts":
        'import { apiClient } from "@/api/client";\n// publicApiClient.get("/api/v1/comment/");\napiClient.get("/api/v1/private/");\n',
    });
    expect(findings(root)).toEqual({ found: [], problems: [] });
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
