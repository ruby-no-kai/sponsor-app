import { RAILS_PATHS, SPA_PATHS } from "../src/routes/paths.ts";

// Where the function sends an SPA page load: Rails' UiShellsController, which serves index.html.
export const SHELL_URI = "/_ui/shell";

// The regular expression matchPath({path, end: true}) applies: a dynamic segment is one segment,
// the match ignores case and a trailing slash.
export function patternSource(pattern: string): string {
  const segments = pattern
    .split("/")
    .filter((segment) => segment !== "")
    .map((segment) => {
      if (/[*?]/.test(segment)) throw new Error(`unsupported path pattern: ${pattern}`);
      return segment.startsWith(":") ? "[^\\/]+" : segment.replace(/[.+^${}()|[\]\\-]/g, "\\$&");
    });
  return `^${segments.map((segment) => `\\/${segment}`).join("")}\\/*$`;
}

const regexList = (patterns: readonly string[]) =>
  patterns.length === 0
    ? "[]"
    : `[\n${patterns.map((pattern) => `  /${patternSource(pattern)}/i,`).join("\n")}\n]`;

// A CloudFront Function (cloudfront-js-2.0) on viewer requests doing what the ui/ dev server does:
// a page load of an SPA path gets the SPA, everything else goes to Rails as it is.
export function routerFunctionSource(): string {
  return `// Generated from ui/src/routes/paths.ts by ui/vite/cloudfront-router.ts. Run \`mise run gen\`.
var SPA_PATHS = ${regexList(SPA_PATHS)};
var RAILS_PATHS = ${regexList(RAILS_PATHS)};

function matches(patterns, uri) {
  for (var i = 0; i < patterns.length; i++) {
    if (patterns[i].test(uri)) return true;
  }
  return false;
}

function isSpaPath(uri) {
  return !matches(RAILS_PATHS, uri) && matches(SPA_PATHS, uri);
}

// Sec-Fetch-Dest tells a page load from fetch() or a subresource. Accept stands in for clients
// that do not send it.
function isNavigation(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  var dest = request.headers["sec-fetch-dest"];
  if (dest) return dest.value === "document";
  var accept = request.headers["accept"];
  return accept ? accept.value.indexOf("text/html") !== -1 : false;
}

// The shell is the same page for every visitor, so cookies and the query string leave the cache
// key and the shell shares one cached copy.
function handler(event) {
  var request = event.request;
  if (isNavigation(request) && isSpaPath(request.uri)) {
    request.uri = ${JSON.stringify(SHELL_URI)};
    request.cookies = {};
    request.querystring = {};
  }
  return request;
}
`;
}

if (import.meta.main) process.stdout.write(routerFunctionSource());
