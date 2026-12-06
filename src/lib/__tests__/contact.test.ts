import { afterEach, describe, expect, it, vi } from "vitest";
import { parseAddress } from "@/lib/address";
import { POST } from "@/app/api/contact/route";

const post = (body: unknown, ip = "1.1.1.1") =>
  POST(new Request("http://x/api/contact", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify(body) }));
const valid = { email: "visitor@example.org", name: "Ada", kind: "tool-request", message: "Please add a PDF rotator." };

describe("parseAddress", () => {
  it("reads plain and named addresses", () => {
    expect(parseAddress("me@example.com")).toEqual({ email: "me@example.com" });
    expect(parseAddress('"Tools Kit" <hi@example.com>')).toEqual({ name: "Tools Kit", email: "hi@example.com" });
    expect(parseAddress("nope")).toBeNull();
    expect(parseAddress(undefined)).toBeNull();
  });
});

describe("POST /api/contact with Brevo", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("answers 503 until the three variables are set", async () => {
    vi.stubEnv("BREVO_API_KEY", "");
    expect((await post(valid, "2.2.2.2")).status).toBe(503);
  });

  it("sends one Brevo transactional email with the visitor as reply-to", async () => {
    vi.stubEnv("BREVO_API_KEY", "test-key");
    vi.stubEnv("CONTACT_TO", "owner@example.com");
    vi.stubEnv("CONTACT_FROM", "Plainbench <hello@example.com>");
    const fetch = vi.fn().mockResolvedValue(new Response('{"messageId":"<1@brevo>"}', { status: 201 }));
    vi.stubGlobal("fetch", fetch);
    expect((await post(valid, "3.3.3.3")).status).toBe(204);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.headers["api-key"]).toBe("test-key");
    expect(JSON.parse(init.body)).toEqual({
      sender: { name: "Plainbench", email: "hello@example.com" },
      to: [{ email: "owner@example.com" }],
      replyTo: { email: "visitor@example.org", name: "Ada" },
      subject: "[Plainbench] Tool request from Ada",
      textContent: "Please add a PDF rotator.\n\n— Ada <visitor@example.org>",
    });
  });

  it("reports 502 and logs only the status when Brevo refuses", async () => {
    vi.stubEnv("BREVO_API_KEY", "bad");
    vi.stubEnv("CONTACT_TO", "owner@example.com");
    vi.stubEnv("CONTACT_FROM", "hello@example.com");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"code":"unauthorized","message":"Key not found"}', { status: 401 })));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await post(valid, "4.4.4.4")).status).toBe(502);
    expect(log).toHaveBeenCalledWith("contact: Brevo answered 401 (unauthorized)");
    expect(log.mock.calls.flat().join(" ")).not.toContain("bad");
  });
});
