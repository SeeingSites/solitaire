// The security headers Vercel sends with the game (vercel.json). They are configuration, not
// code: nothing else in the build would notice if a policy were dropped or loosened, so this
// holds them in place. The policy was checked against the deployed game in a browser.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// vitest runs from frontend/.
const config = JSON.parse(readFileSync(resolve(process.cwd(), "../vercel.json"), "utf8"));
const rule = config.headers?.[0];
const sent: Record<string, string> = Object.fromEntries(
  (rule?.headers ?? []).map((h: { key: string; value: string }) => [h.key, h.value]),
);

describe("the headers Vercel sends", () => {
  it("are sent with every file", () => {
    expect(rule.source).toBe("/(.*)");
  });

  it("are the five that matter, plus the older frame rule", () => {
    expect(Object.keys(sent)).toEqual([
      "Content-Security-Policy",
      "Strict-Transport-Security",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "X-Frame-Options",
      "Permissions-Policy",
    ]);
    expect(sent["Strict-Transport-Security"]).toBe("max-age=31536000");
    expect(sent["X-Content-Type-Options"]).toBe("nosniff");
    expect(sent["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(sent["X-Frame-Options"]).toBe("DENY");
  });

  it("keep the game to its own code", () => {
    const csp = sent["Content-Security-Policy"];
    expect(csp).toContain("default-src 'self'");
    // The build has no inline script and evaluates nothing.
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("allow the web font the page asks for, and nothing else from elsewhere", () => {
    const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
    const csp = sent["Content-Security-Policy"];
    if (html.includes("fonts.googleapis.com")) {
      expect(csp).toContain("style-src 'self' 'unsafe-inline' https://fonts.googleapis.com");
      expect(csp).toContain("font-src 'self' https://fonts.gstatic.com");
    }
    // Everything the page fetches at runtime is its own: no analytics, no third-party API.
    expect(csp).toContain("connect-src 'self'");
  });
});
