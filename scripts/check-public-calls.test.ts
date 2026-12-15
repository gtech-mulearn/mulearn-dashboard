// biome-ignore-all lint/suspicious/noTemplateCurlyInString: the fixtures are source code with template literals in it
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { findings, LIST, normalizePath, run } from "./check-public-calls";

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
        "function qsOf(p: unknown): string { return String(p); }",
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
    // `${qs}` can't be worked out, but it ends the path: it can only be a query string.
    expect(findings(root).problems).toEqual([]);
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
    ["/api/v1/a/{*}", "/api/v1/a/"],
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

  it("passes when every call is listed, and doesn't check signed-out apiClient lines", () => {
    const { code, errors } = check(`${HEADER}${IG}\n${SIGNED_OUT_LINE}\n`);
    expect(errors).toEqual([
      "Public calls OK: 1 endpoints called without a session, all listed; 1 signed-out apiClient lines not checked.",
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
