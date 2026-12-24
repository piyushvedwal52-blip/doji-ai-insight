import { describe, expect, test } from "bun:test";
import { authErrorMessage, safeReturnPath } from "./auth-flow";

describe("one sign-in gate", () => {
  test("preserves the requested app path, query and fragment", () => {
    expect(safeReturnPath("/deep-research?session=123#findings")).toBe("/deep-research?session=123#findings");
    expect(safeReturnPath("/ipo/example")).toBe("/ipo/example");
  });
  test("rejects external redirects and sign-in loops", () => {
    for (const path of ["https://evil.example", "//evil.example", "/\\evil.example", "/auth?redirect=/brain", "/reset-password", undefined]) expect(safeReturnPath(path)).toBe("/");
  });
  test("wrong and expired codes get the same clear, private error", () => {
    expect(authErrorMessage({ code: "otp_expired" }, "verify")).toBe("That code is incorrect or has expired. Please try again or request a new code.");
    expect(authErrorMessage({ message: "No such user" }, "verify")).toBe(authErrorMessage({ code: "otp_expired" }, "verify"));
  });
  test("too many requests asks for a minute without exposing existence", () => {
    expect(authErrorMessage({ status: 429 }, "send")).toBe("Please wait a minute and try again");
    expect(authErrorMessage({ code: "over_email_send_rate_limit" }, "verify")).toBe("Please wait a minute and try again");
    expect(authErrorMessage({ message: "Email not found" }, "send")).toBe("Could not send a code right now. Please try again.");
  });
});