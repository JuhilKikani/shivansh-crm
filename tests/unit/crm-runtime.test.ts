import { describe, expect, it, vi } from "vitest";
import { startCrmRead } from "@/lib/crm/read-request";
import { classifyBackendError } from "@/lib/crm/backend-error";

describe("CRM read lifecycle", () => {
  it("defers a read so Strict Mode teardown can prevent redundant work", async () => {
    const read = vi.fn(async () => {});
    const onError = vi.fn();
    startCrmRead(read, onError)();
    await Promise.resolve();
    expect(read).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });
  it("aborts a pending read and consumes its rejection", async () => {
    const onError = vi.fn();
    let seen: AbortSignal | undefined;
    const stop = startCrmRead(signal => new Promise((resolve, reject) => {
      seen = signal;
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }), onError);
    await Promise.resolve();
    stop();
    await Promise.resolve();
    expect(seen?.aborted).toBe(true);
    expect(onError).not.toHaveBeenCalled();
  });
  it("reports genuine failures", async () => {
    const error = Error("connection failed");
    const onError = vi.fn();
    startCrmRead(async () => { throw error; }, onError);
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(error));
  });
});

describe("Firestore diagnostics", () => {
  it("classifies the index error without exposing the original message", () => {
    const result = classifyBackendError({ code: 9, message: "The query requires an index. Private details." });
    expect(result).toMatchObject({ code: "FIRESTORE_INDEX_REQUIRED", status: 503 });
    expect(result.message).not.toContain("Private details");
  });
  it("distinguishes server IAM failures from quota and invalid queries", () => {
    expect(classifyBackendError({ code: 7 }).code).toBe("FIREBASE_PERMISSION_DENIED");
    expect(classifyBackendError({ code: 8 }).status).toBe(429);
    expect(classifyBackendError({ code: 3 }).code).toBe("FIRESTORE_QUERY_INVALID");
  });
});
