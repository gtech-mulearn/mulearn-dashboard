import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { seg } from "@/api/paths";
import { PATH_SEPARATORS, routeParam } from "./route-param";

const SRC = path.resolve(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [full]
      : [];
  });
}

// What Next hands a page for an address segment: the segment decoded, then encodeURIComponent.
const handedOver = (value: string) => encodeURIComponent(value);

describe("routeParam", () => {
  it("gives the value Next encoded", () => {
    expect(routeParam(handedOver("john@mulearn"))).toBe("john@mulearn");
    expect(routeParam(handedOver("Ann Mary é+1"))).toBe("Ann Mary é+1");
  });

  it("leaves an id, a UUID and a slug as they are", () => {
    for (const id of [
      "42",
      "0f8fad5b-d9cb-469f-a165-70867728950e",
      "techcorp-india",
    ]) {
      expect(routeParam(id)).toBe(id);
    }
  });

  it("gives a value seg() encodes once, as the address held it", () => {
    for (const value of ["john@mulearn", "a b", "50%", "é", "x+y"]) {
      expect(seg(routeParam(handedOver(value)))).toBe(
        encodeURIComponent(value),
      );
    }
  });

  it("keeps a value that would hold a separator as Next handed it", () => {
    // An address such as /dashboard/manage-events/5%2Fco-owners%2F9, or a muid built from a full
    // name that holds one. Decoded, an inline path (dashboard #714) would call another endpoint.
    for (const value of [
      "5/co-owners/9",
      "a?b",
      "a#b",
      "a\\b",
      "rameshs/okumar@mulearn",
    ]) {
      expect(routeParam(handedOver(value))).toBe(handedOver(value));
      expect(routeParam([handedOver(value)])).toBe(handedOver(value));
    }
  });

  it("keeps every separator the proxy refuses", () => {
    for (const char of PATH_SEPARATORS) {
      expect(routeParam(handedOver(`a${char}b`))).toBe(handedOver(`a${char}b`));
    }
  });

  it("gives seg() a separator value it keeps inside one segment", () => {
    const sent = seg(routeParam(handedOver("5/co-owners/9")));
    expect(sent).not.toMatch(/[/?#\\]/);
    expect(decodeURIComponent(sent)).toBe(handedOver("5/co-owners/9"));
  });

  it("takes the first value of an array and keeps undefined", () => {
    expect(routeParam(["a%40b", "c"])).toBe("a@b");
    expect(routeParam(undefined)).toBeUndefined();
  });

  it("returns a value that isn't valid percent-encoding as it is", () => {
    expect(routeParam("%E0%A4%A")).toBe("%E0%A4%A");
  });
});

describe("route params are read through routeParam", () => {
  // `params` in a page, under any name for the page's props (awaited, passed to use() or read with
  // .then()), and any mention of useParams, its import included. A file is checked as a whole: it
  // reads a param, so it holds a routeParam( call. That can't tell a file that wraps one of two
  // params; the page tests check what the muid pages pass on.
  const READS_PARAMS =
    /\bawait\s+(?:[\w$]+\.)*params\b|\buse\(\s*(?:[\w$]+\.)*params\b|\bparams\s*\.\s*then\s*\(|\buseParams\b/;

  it("recognises each way of reading a param", () => {
    for (const read of [
      "const { id } = await params;",
      "const { id } = await props.params;",
      "const { id } = use(params);",
      "const { id } = use(props.params);",
      "params.then(({ id }) => id);",
      "const params = useParams();",
      "const params = useParams<{ id: string }>();",
      "const { id } = await pageProps.params;",
      "const { id } = await context.params;",
      "const { id } = use(pageProps.params);",
      "const params = useParams<Record<string, string>>();",
      'import { useParams as useRouteParams } from "next/navigation";',
    ]) {
      expect(READS_PARAMS.test(read)).toBe(true);
    }
  });

  it("every file that reads a route param decodes it with routeParam", () => {
    const missing = sourceFiles(SRC)
      .filter((file) => READS_PARAMS.test(readFileSync(file, "utf8")))
      .filter((file) => !readFileSync(file, "utf8").includes("routeParam("))
      .map((file) => path.relative(SRC, file));
    expect(missing).toEqual([]);
  });

  it("nothing but routeParam decodes a value", () => {
    // A second decode would turn an address's %2540 back into %40 and then @, and would undo the
    // separator check above.
    const decoding = sourceFiles(SRC)
      .filter((file) =>
        /decodeURI(?:Component)?\s*\(|\bunescape\s*\(/.test(
          readFileSync(file, "utf8"),
        ),
      )
      .map((file) => path.relative(SRC, file));
    expect(decoding).toEqual(["lib/route-param.ts"]);
  });

  it("finds the files it checks", () => {
    const reading = sourceFiles(SRC).filter((file) =>
      READS_PARAMS.test(readFileSync(file, "utf8")),
    );
    expect(reading.length).toBeGreaterThanOrEqual(15);
  });
});
