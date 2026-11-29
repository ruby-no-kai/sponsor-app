import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isSpaPathname } from "../src/routes/paths.ts";
import { SHELL_URI, patternSource, routerFunctionSource } from "./cloudfront-router.ts";

type Request = {
  method: string;
  uri: string;
  headers: Record<string, { value: string }>;
  cookies: Record<string, { value: string }>;
  querystring: Record<string, { value: string }>;
};

// Loads the generated function as CloudFront would, returning its handler.
function loadHandler(): (event: { request: Request }) => Request {
  return new Function(`${routerFunctionSource()}\nreturn handler;`)();
}

function route(
  uri: string,
  headers: Record<string, string> = { "sec-fetch-dest": "document" },
  method = "GET",
): Request {
  const request: Request = {
    method,
    uri,
    headers: Object.fromEntries(Object.entries(headers).map(([name, value]) => [name, { value }])),
    cookies: { "__Host-rk-sponsorapp2-sess": { value: "session" } },
    querystring: { hl: { value: "ja" } },
  };
  return loadHandler()({ request });
}

function routed(...args: Parameters<typeof route>): string {
  return route(...args).uri;
}

const SAMPLES = [
  "/",
  "/admin",
  "/admin/",
  "/ADMIN/Conferences",
  "/admin/conferences/rubykaigi2048",
  "/admin/conferences/rubykaigi2048/invoices",
  "/admin/conferences/rubykaigi2048/invoices.csv",
  "/admin/conferences/rubykaigi2048/sponsors_yml",
  "/admin/conferences/rubykaigi2048/plans/12",
  "/admin/organizations/example.co.jp",
  "/admin/session/new",
  "/admin/session/github",
  "/conferences/rubykaigi2048/sponsorship",
  "/conferences/rubykaigi2048/sponsorship/events/3/edit",
  "/conferences/rubykaigi2048/sponsorship/expense_files/3",
  "/rubykaigi.sponsor_app.AdminService/GetViewer",
  "/_ui/assets/index.js",
  "/vite/assets/application.js",
];

describe("patternSource", () => {
  it("rejects patterns matchPath reads differently", () => {
    assert.throws(() => patternSource("/admin/*"));
    assert.throws(() => patternSource("/admin/:id?"));
  });
});

describe("routerFunctionSource", () => {
  it("sends the page loads isSpaPathname takes to the shell", () => {
    for (const path of SAMPLES) {
      assert.equal(routed(path) === SHELL_URI, isSpaPathname(path), path);
    }
  });

  it("sends anything else to Rails as it is", () => {
    assert.equal(routed("/admin", { "sec-fetch-dest": "empty" }), "/admin");
    assert.equal(routed("/admin", { "sec-fetch-dest": "document" }, "POST"), "/admin");
    assert.equal(routed("/admin/session/github"), "/admin/session/github");
  });

  it("takes Accept for clients without Sec-Fetch-Dest", () => {
    assert.equal(routed("/admin", { accept: "text/html,application/xhtml+xml" }), SHELL_URI);
    assert.equal(routed("/admin", { accept: "application/json" }), "/admin");
    assert.equal(routed("/admin", {}), "/admin");
  });

  it("drops cookies and the query string from a shell request only", () => {
    const shell = route("/admin");
    assert.deepEqual([shell.cookies, shell.querystring], [{}, {}]);

    const rails = route("/admin/session/github");
    assert.deepEqual(Object.keys(rails.cookies), ["__Host-rk-sponsorapp2-sess"]);
    assert.deepEqual(Object.keys(rails.querystring), ["hl"]);
  });
});
