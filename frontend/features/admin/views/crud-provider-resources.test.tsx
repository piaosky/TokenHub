import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { providerConfig, providerResourceConfig } from "../resources/provider-model-config";
import { providerResourcePayload } from "../resources/payloads";

import { EditModal } from "./settings-table";
import { type AdminUser, type AppData, type Provider, type ProviderResource } from "../core/types";
import { CrudView } from "./crud-projects";

const adminUser = {
  id: "usr_admin",
  username: "admin",
  name: "Admin",
  email: "admin@example.test",
  role: "admin",
  team_ids: [],
  created_at: "2026-08-18T00:00:00Z",
} as unknown as AdminUser;

function emptyAppData(): AppData {
  return {
    providers: [],
    providerResources: [],
    providerModels: [],
    models: [],
    routes: [],
    apiKeys: [],
    projects: [],
    teams: [],
    users: [],
    announcements: [],
    auditEvents: [],
    alerts: [],
    alertDeliveries: [],
    approvals: [],
    monitors: [],
    breakdown: { projects: [], models: [], members: [], providers: [], provider_resources: [], cost_centers: [] },
    usageTimeseries: [],
    overview: null,
    providerMonitoring: [],
    logs: [],
  } as unknown as AppData;
}

function appDataWithResource(): AppData {
  const data = emptyAppData();
  data.providers = [{
    id: "prv_test",
    name: "Test Provider",
    type: "openai_compatible",
    status: "active",
    healthy: true,
    priority: 1,
    created_at: "2026-08-18T00:00:00Z",
    updated_at: "2026-08-18T00:00:00Z",
  } as unknown as Provider];
  data.providerResources = [{
    id: "rsrc_test",
    provider_id: "prv_test",
    name: "glm-key-1",
    resource_type: "api_key",
    status: "active",
    healthy: true,
    priority: 1,
    weight: 100,
    max_concurrency: 5,
    created_at: "2026-08-18T00:00:00Z",
    updated_at: "2026-08-18T00:00:00Z",
  } as unknown as ProviderResource];
  return data;
}

function renderResourceTable(data: AppData) {
  const config = providerResourceConfig();
  const items = config.list(data);
  return render(
    <CrudView
      config={config}
      data={data}
      user={adminUser}
      items={items}
      totalItems={items.length}
      query=""
      pagination={{
        page: 1,
        pageSize: 20,
        pageCount: 1,
        startIndex: 0,
        endIndex: items.length,
        setPage: () => {},
        setPageSize: () => {},
      }}
      categoryFilter="all"
      onCategoryFilter={() => {}}
      onQuery={() => {}}
      onCreate={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      onAction={() => {}}
      onToolbarAction={() => {}}
    />,
  );
}

describe("CrudView provider resource table", () => {
  it("renders resource rows through the generic table instead of the channel monitor", () => {
    const { container } = renderResourceTable(appDataWithResource());
    // The api_key resource row must appear with its own columns.
    expect(screen.getByText("glm-key-1")).toBeTruthy();
    expect(screen.getByText("账号类型")).toBeTruthy();
    // The provider list's category tabs and onboarding empty state must not leak in.
    expect(screen.queryByText("还没有 Provider 渠道")).toBeNull();
    // The provider channel monitor renders cards, the generic table renders a <table>.
    expect(container.querySelector("table")).toBeTruthy();
  });

  it("shows the resource-specific empty state when no resources exist", () => {
    renderResourceTable(emptyAppData());
    expect(screen.getByText("还没有账号资源")).toBeTruthy();
    expect(screen.getAllByText("添加账号资源").length).toBeGreaterThan(0);
  });
});

function appDataWithSubscriptionResource(): AppData {
  const data = emptyAppData();
  data.providers = [{
    id: "prv_test",
    name: "Test Provider",
    type: "openai",
    status: "active",
    healthy: true,
    priority: 1,
    created_at: "2026-08-18T00:00:00Z",
    updated_at: "2026-08-18T00:00:00Z",
  } as unknown as Provider];
  data.providerResources = [{
    id: "rsrc_codex",
    provider_id: "prv_test",
    name: "codex-account-1",
    resource_type: "openai_subscription",
    status: "active",
    healthy: true,
    priority: 1,
    weight: 100,
    max_concurrency: 3,
    created_at: "2026-08-18T00:00:00Z",
    updated_at: "2026-08-18T00:00:00Z",
  } as unknown as ProviderResource];
  return data;
}

describe("provider resource row actions", () => {
  it("shows the channel-editor action only for subscription resources", () => {
    renderResourceTable(appDataWithSubscriptionResource());
    // Rich subscription editing (quota card, live test, token renewal) lives
    // in the provider channel editor, so the row must link to it.
    expect(screen.getByRole("button", { name: "打开渠道编辑" })).toBeTruthy();
  });

  it("hides the channel-editor action for api_key resources", () => {
    renderResourceTable(appDataWithResource());
    expect(screen.queryByRole("button", { name: "打开渠道编辑" })).toBeNull();
  });
});

describe("account resource terminology", () => {
  it("titles the resource modal with the unified account-resource term", () => {
    render(
      <EditModal
        state={{ config: providerResourceConfig() }}
        api={{ baseURL: "http://localhost", adminToken: "" }}
        data={appDataWithResource()}
        currentUser={adminUser}
        loading={false}
        onClose={() => {}}
        onSave={() => {}}
      />,
    );
    // The modal title must use the unified "账号资源" term; "账号集成" is
    // reserved for the wizard's integration-vs-direct-key credential mode.
    expect(screen.getByRole("heading", { name: "账号资源" })).toBeTruthy();
    expect(screen.queryByText("账号集成")).toBeNull();
  });
});

import { providerAccountResourceSummary } from "../domain/entities";

describe("providerAccountResourceSummary", () => {
  it("counts api_key resources, not only subscriptions", () => {
    const provider = { id: "prv_test" } as never;
    const data = {
      providerResources: [
        { provider_id: "prv_test", resource_type: "api_key", status: "active", healthy: true, name: "glm-key-1" },
        { provider_id: "prv_test", resource_type: "openai_subscription", status: "active", healthy: true, name: "codex-acct" },
        { provider_id: "prv_other", resource_type: "api_key", status: "active", healthy: true, name: "other" },
      ],
    } as never;
    const view = providerAccountResourceSummary(provider, data) as { props: { children: Array<{ props: { children: unknown } }> } };
    const counter = view.props.children[0].props.children;
    // Both the api_key and the subscription resource count; the other provider's
    // resource must not leak in.
    expect(counter).toEqual([2, "/", 2, " ", "启用"]);
  });

  it("falls back to the direct-key hint when no resources exist", () => {
    const provider = { id: "prv_test" } as never;
    const data = { providerResources: [] } as never;
    const view = providerAccountResourceSummary(provider, data);
    expect(JSON.stringify(view)).toContain("直接 API Key");
  });
});

describe("provider channel list empty-state hint", () => {
  it("falls back to the direct-key hint when the provider has no resources", () => {
    const data = appDataWithResource();
    data.providerResources = [];
    const config = providerConfig();
    const items = config.list(data);
    render(
      <CrudView
        config={config}
        data={data}
        user={adminUser}
        items={items}
        totalItems={items.length}
        query=""
        pagination={{
          page: 1,
          pageSize: 20,
          pageCount: 1,
          startIndex: 0,
          endIndex: items.length,
          setPage: () => {},
          setPageSize: () => {},
        }}
        categoryFilter="all"
        onCategoryFilter={() => {}}
        onQuery={() => {}}
        onCreate={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onAction={() => {}}
        onToolbarAction={() => {}}
      />,
    );
    // The routing summary must show the direct-key hint, not "0 account resources".
    expect(screen.getAllByText(/直接 API Key/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/0 账号资源/)).toBeNull();
  });

  it("keeps counting account resources when the provider has them", () => {
    const data = appDataWithResource();
    const config = providerConfig();
    const items = config.list(data);
    render(
      <CrudView
        config={config}
        data={data}
        user={adminUser}
        items={items}
        totalItems={items.length}
        query=""
        pagination={{
          page: 1,
          pageSize: 20,
          pageCount: 1,
          startIndex: 0,
          endIndex: items.length,
          setPage: () => {},
          setPageSize: () => {},
        }}
        categoryFilter="all"
        onCategoryFilter={() => {}}
        onQuery={() => {}}
        onCreate={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onAction={() => {}}
        onToolbarAction={() => {}}
      />,
    );
    expect(screen.getByText(/1 账号资源/)).toBeTruthy();
    expect(screen.queryByText("直接 API Key")).toBeNull();
  });
});

describe("pre-filled account-resource modal cancel path", () => {
  it("offers explicit close and cancel controls that dismiss the modal", () => {
    const data = appDataWithResource();
    const onClose = () => { closed = true; };
    let closed = false;
    render(
      <EditModal
        state={{
          config: providerResourceConfig(),
          initialValues: {
            provider_id: "prv_test",
            resource_type: "api_key",
            base_url: "",
            status: "active",
          },
        }}
        api={{ baseURL: "http://localhost", adminToken: "" }}
        data={data}
        currentUser={adminUser}
        loading={false}
        onClose={onClose}
        onSave={() => {}}
      />,
    );
    // The pre-filled Provider selection and its concurrency hint render.
    expect(screen.getByText("多管理员同时创建 Provider 时，资源表单可能需要手动确认 Provider 选择。")).toBeTruthy();
    expect((screen.getAllByRole("combobox")[0] as HTMLSelectElement).value).toBe("prv_test");
    // Explicit cancel and close controls exist and dismiss the modal.
    fireEvent.click(screen.getByText("取消"));
    expect(closed).toBe(true);
    closed = false;
    fireEvent.click(screen.getByTitle("关闭"));
    expect(closed).toBe(true);
  });
});

describe("api_key resource save flow", () => {
  it("collects the form values needed to persist a new api_key resource", async () => {
    const data = appDataWithResource();
    const saved: Array<Record<string, string>> = [];
    const { container } = render(
      <EditModal
        state={{
          config: providerResourceConfig(),
          initialValues: {
            provider_id: "prv_test",
            resource_type: "api_key",
            base_url: "",
            status: "active",
          },
        }}
        api={{ baseURL: "http://localhost", adminToken: "" }}
        data={data}
        loading={false}
        onClose={() => {}}
        onSave={(values) => { saved.push(values); }}
      />,
    );
    const field = (key: string) =>
      container.querySelector(`[data-field-key="${key}"] input, [data-field-key="${key}"] textarea`);
    fireEvent.change(field("name")!, { target: { value: "glm-key-2" } });
    fireEvent.change(field("api_key")!, { target: { value: "sk-save-flow-key" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({
      name: "glm-key-2",
      api_key: "sk-save-flow-key",
      provider_id: "prv_test",
      resource_type: "api_key",
    });
  });

  it("maps scheduling fields onto the create payload and keeps clear-to-zero semantics", () => {
    const payload = providerResourcePayload({
      name: "glm-key-2",
      provider_id: "prv_test",
      resource_type: "api_key",
      api_key: "sk-save-flow-key",
      max_concurrency: "5",
      rate_limit_rpm: "60",
    });
    expect(payload).toMatchObject({
      provider_id: "prv_test",
      resource_type: "api_key",
      api_key: "sk-save-flow-key",
      max_concurrency: 5,
      rate_limit_rpm: 60,
      weight: 100,
      priority: 1,
    });
    const cleared = providerResourcePayload({
      name: "glm-key-3",
      provider_id: "prv_test",
      resource_type: "api_key",
      api_key: "sk-2",
      max_concurrency: "",
      rate_limit_rpm: "",
    });
    expect(cleared.max_concurrency).toBe(0);
    expect(cleared.rate_limit_rpm).toBe(0);
  });
});
