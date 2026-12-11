import { describe, expect, it, vi } from "vitest";
import { api, setUnauthorizedHandler } from "../apiClient";

describe("apiClient unauthorized handling", () => {
  it("installs one interceptor and ignores login credential failures", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    setUnauthorizedHandler(handler);

    expect(api.interceptors.response.handlers).toHaveLength(1);

    const rejected = api.interceptors.response.handlers[0].rejected({
      response: { status: 401 },
      config: { url: "/auth/login" },
    });
    await expect(rejected).rejects.toMatchObject({ response: { status: 401 } });
    expect(handler).not.toHaveBeenCalled();
  });

  it("logs out for a definitive unauthorized response on a protected request", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);

    const rejected = api.interceptors.response.handlers[0].rejected({
      response: { status: 401 },
      config: { url: "/users/me" },
    });
    await expect(rejected).rejects.toMatchObject({ response: { status: 401 } });
    expect(handler).toHaveBeenCalledOnce();
  });
});
