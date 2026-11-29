// Generated from ui/src/routes/paths.ts by ui/vite/cloudfront-router.ts. Run `mise run gen`.
var SPA_PATHS = [
  /^\/admin\/*$/i,
  /^\/admin\/session\/new\/*$/i,
  /^\/admin\/conferences\/*$/i,
  /^\/admin\/conferences\/new\/*$/i,
  /^\/admin\/conferences\/new\/template\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/edit\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/attendees_keeper\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/table_view\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/form_descriptions\/new\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/form_descriptions\/[^\/]+\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/form_descriptions\/[^\/]+\/edit\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/plans\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/plans\/new\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/plans\/[^\/]+\/edit\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/sponsorships\/[^\/]+\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/sponsorships\/[^\/]+\/edit\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/sponsorships\/[^\/]+\/editing_history\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/sponsorships\/[^\/]+\/staff_notes\/*$/i,
  /^\/admin\/organizations\/*$/i,
  /^\/admin\/organizations\/new\/*$/i,
  /^\/admin\/organizations\/[^\/]+\/*$/i,
  /^\/admin\/organizations\/[^\/]+\/edit\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/booth_assignment\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/events\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/events\/[^\/]+\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/events\/[^\/]+\/edit\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/events\/[^\/]+\/editing_history\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/announcements\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/announcements\/new\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/announcements\/[^\/]+\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/announcements\/[^\/]+\/edit\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/broadcasts\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/broadcasts\/new\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/broadcasts\/[^\/]+\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/broadcasts\/[^\/]+\/edit\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/expense_reports\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/sponsorships\/[^\/]+\/expense_report\/*$/i,
  /^\/admin\/conferences\/[^\/]+\/invoices\/*$/i,
  /^\/*$/i,
  /^\/conferences\/*$/i,
  /^\/session\/new\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/new\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/edit\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/exhibition\/new\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/exhibition\/edit\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/events\/new\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/events\/[^\/]+\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/events\/[^\/]+\/edit\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/broadcasts\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/pass_redemptions\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/pass_redemptions\/[^\/]+\/retraction\/new\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/pass_redemptions\/[^\/]+\/retraction\/*$/i,
  /^\/conferences\/[^\/]+\/sponsorship\/expense_report\/*$/i,
];
var RAILS_PATHS = [];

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
    request.uri = "/_ui/shell";
    request.cookies = {};
    request.querystring = {};
  }
  return request;
}
