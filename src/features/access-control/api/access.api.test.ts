import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("@/api/client", () => ({ apiClient: client }));

import {
  auditEntry,
  catalogue,
  checkResult,
  directGrant,
  holder,
  ok,
  pagination,
  personAccess,
  role,
  roleDetail,
} from "../testing/fixtures";
import {
  assignRole,
  createRole,
  deleteRole,
  fetchAudit,
  fetchCatalogue,
  fetchCheck,
  fetchMyAccess,
  fetchPermission,
  fetchPerson,
  fetchRole,
  fetchRolePeople,
  fetchRoles,
  giveDirectGrant,
  previewGrants,
  revokeLink,
  saveGrants,
  takeDirectGrant,
  undoEntry,
  updateRole,
  withQuery,
} from "./access.api";

const BASE = "/api/v1/dashboard/access";
const STRICT = { strictSchema: true, skipAuthRedirectOn403: true };

beforeEach(() => {
  for (const fn of Object.values(client)) fn.mockReset();
});

describe("withQuery", () => {
  it("leaves out empty values and encodes the rest", () => {
    expect(withQuery("/x/", { a: "", b: undefined, c: null, d: " " })).toBe(
      "/x/",
    );
    expect(withQuery("/x/", { search: "a&b", page: 2 })).toBe(
      "/x/?search=a%26b&page=2",
    );
  });
});

describe("reads", () => {
  it.each([
    [
      "catalogue",
      () => fetchCatalogue(),
      `${BASE}/catalogue/`,
      catalogue,
      catalogue,
    ],
    [
      "roles",
      () => fetchRoles(),
      `${BASE}/roles/`,
      { roles: [role()] },
      [role()],
    ],
    [
      "role",
      () => fetchRole("r-1"),
      `${BASE}/roles/r-1/`,
      roleDetail(),
      roleDetail(),
    ],
    [
      "person",
      () => fetchPerson("u-1"),
      `${BASE}/people/u-1/`,
      personAccess,
      personAccess,
    ],
    [
      "permission (name encoded)",
      () => fetchPermission("a b"),
      `${BASE}/permissions/a%20b/`,
      {},
      {},
    ],
    [
      "me",
      () => fetchMyAccess(),
      "/api/v1/me/access",
      { permissions: [] },
      { permissions: [] },
    ],
  ])("%s calls its route strictly and returns the payload", async (_n, call, url, body, want) => {
    client.get.mockResolvedValue(ok(body));
    await expect(call()).resolves.toEqual(want);
    expect(client.get).toHaveBeenCalledWith(url, expect.anything(), STRICT);
  });

  it("pages a role's people with its search", async () => {
    client.get.mockResolvedValue(ok({ data: [holder], pagination }));
    await fetchRolePeople("r-1", { pageIndex: 2, perPage: 20, search: "ravi" });
    expect(client.get.mock.calls[0][0]).toBe(
      `${BASE}/roles/r-1/people/?pageIndex=2&perPage=20&search=ravi`,
    );
  });

  it("checks with an interest group only when one is given", async () => {
    client.get.mockResolvedValue(ok(checkResult()));
    await fetchCheck({ user: "u-1", permission: "event.create" });
    await fetchCheck({ user: "u-1", permission: "event.create", ig: "ig-web" });
    expect(client.get.mock.calls[0][0]).toBe(
      `${BASE}/check/?user=u-1&permission=event.create`,
    );
    expect(client.get.mock.calls[1][0]).toBe(
      `${BASE}/check/?user=u-1&permission=event.create&ig=ig-web`,
    );
  });

  it("filters the audit log and leaves out filters not set", async () => {
    client.get.mockResolvedValue(ok({ data: [auditEntry()], pagination }));
    await fetchAudit({ pageIndex: 1, perPage: 20, role: "r-1", action: "" });
    expect(client.get.mock.calls[0][0]).toBe(
      `${BASE}/audit/?pageIndex=1&perPage=20&role=r-1`,
    );
  });

  it("passes a failure through", async () => {
    client.get.mockRejectedValue(new Error("403"));
    await expect(fetchRoles()).rejects.toThrow("403");
  });
});

describe("writes", () => {
  it("creates, renames and deletes a role", async () => {
    client.post.mockResolvedValue(ok({ role: role() }, "Role created."));
    client.patch.mockResolvedValue(ok({ role: role({ title: "Editor" }) }));
    client.delete.mockResolvedValue(ok({}));

    await expect(
      createRole({ title: "Content Reviewer", scope_kind: "none" }),
    ).resolves.toEqual(role());
    expect(client.post).toHaveBeenCalledWith(
      `${BASE}/roles/`,
      { title: "Content Reviewer", scope_kind: "none" },
      expect.anything(),
      STRICT,
    );

    await expect(updateRole("r-1", { title: "Editor" })).resolves.toMatchObject(
      {
        title: "Editor",
      },
    );
    expect(client.patch.mock.calls[0][0]).toBe(`${BASE}/roles/r-1/`);

    await deleteRole("r-1");
    expect(client.delete.mock.calls[0][0]).toBe(`${BASE}/roles/r-1/`);
  });

  it("previews and saves a grant set; a blank reason is not sent", async () => {
    const grants = [{ permission: "location.view", scope_rule: "everywhere" }];
    client.post.mockResolvedValue(
      ok({ added: [], removed: [], changed: [], holders: 3 }),
    );
    client.put.mockResolvedValue(ok({ role: role(), grants: [] }));

    await expect(previewGrants("r-1", grants)).resolves.toMatchObject({
      holders: 3,
    });
    expect(client.post).toHaveBeenCalledWith(
      `${BASE}/roles/r-1/grants/preview/`,
      { grants },
      expect.anything(),
      STRICT,
    );

    await saveGrants("r-1", grants, "  ");
    await saveGrants("r-1", grants, " audit cleanup ");
    expect(client.put.mock.calls[0].slice(0, 2)).toEqual([
      `${BASE}/roles/r-1/grants/`,
      { grants },
    ]);
    expect(client.put.mock.calls[1][1]).toEqual({
      grants,
      reason: "audit cleanup",
    });
  });

  it("gives and takes back a role", async () => {
    client.post.mockResolvedValue(ok({ link: holder }));
    client.delete.mockResolvedValue(ok({}));
    await expect(
      assignRole("r-1", { user_id: "u-1", ig_id: "ig-web" }),
    ).resolves.toEqual(holder);
    expect(client.post.mock.calls[0].slice(0, 2)).toEqual([
      `${BASE}/roles/r-1/people/`,
      { user_id: "u-1", ig_id: "ig-web" },
    ]);
    await revokeLink("r-1", "l-1");
    expect(client.delete.mock.calls[0][0]).toBe(
      `${BASE}/roles/r-1/people/l-1/`,
    );
  });

  it("gives and takes back a direct grant", async () => {
    client.post.mockResolvedValue(ok({ grant: directGrant }));
    client.delete.mockResolvedValue(ok({}));
    const payload = {
      permission: "voucher.create",
      scope_rule: "everywhere",
      reason: "Karma drive",
    };
    await expect(giveDirectGrant("u-1", payload)).resolves.toEqual(directGrant);
    expect(client.post.mock.calls[0].slice(0, 2)).toEqual([
      `${BASE}/people/u-1/grants/`,
      payload,
    ]);
    await takeDirectGrant("u-1", "g-1");
    expect(client.delete.mock.calls[0][0]).toBe(
      `${BASE}/people/u-1/grants/g-1/`,
    );
  });

  it("undoes an audit entry", async () => {
    client.post.mockResolvedValue(ok({ entry: auditEntry({ undoes: "a-1" }) }));
    await expect(undoEntry("a-1")).resolves.toMatchObject({ undoes: "a-1" });
    expect(client.post.mock.calls[0].slice(0, 2)).toEqual([
      `${BASE}/audit/a-1/undo/`,
      {},
    ]);
  });
});
