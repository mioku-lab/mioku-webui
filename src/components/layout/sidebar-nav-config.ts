export interface SidebarNavItem {
  to: string;
  label: string;
}

export interface SidebarNavGroup {
  id: string;
  label: string;
  items: SidebarNavItem[];
}

export const SIDEBAR_NAV_GROUPS: SidebarNavGroup[] = [
  {
    id: "overview",
    label: "总览",
    items: [
      { to: "/", label: "运行状态" },
      { to: "/ai-usage", label: "使用统计" },
    ],
  },
  {
    id: "ai",
    label: "AI",
    items: [
      { to: "/ai", label: "AI 设置" },
      { to: "/agent", label: "Agent" },
    ],
  },
  {
    id: "extensions",
    label: "扩展",
    items: [
      { to: "/store", label: "插件市场" },
      { to: "/packs", label: "资源包" },
      { to: "/plugins", label: "插件管理" },
      { to: "/services", label: "服务管理" },
      { to: "/adapters", label: "适配器管理" },
    ],
  },
  {
    id: "settings",
    label: "配置",
    items: [
      { to: "/config", label: "Mioku 设置" },
      { to: "/plugin-config", label: "插件配置" },
      { to: "/service-config", label: "服务配置" },
      { to: "/adapter-config", label: "适配器配置" },
    ],
  },
  {
    id: "system",
    label: "系统",
    items: [
      { to: "/data-management", label: "数据管理" },
      { to: "/webui", label: "WebUI 管理" },
      { to: "/about", label: "关于" },
    ],
  },
];

export type SidebarGroupOpenState = Record<string, boolean>;

const STORAGE_KEY = "mioku_webui_sidebar_groups";

export function getDefaultSidebarGroupState(): SidebarGroupOpenState {
  return Object.fromEntries(
    SIDEBAR_NAV_GROUPS.map((group) => [group.id, true]),
  );
}

export function loadSidebarGroupState(): SidebarGroupOpenState {
  const state = getDefaultSidebarGroupState();

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return state;

    const stored: unknown = JSON.parse(raw);
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
      return state;
    }

    for (const group of SIDEBAR_NAV_GROUPS) {
      const value = (stored as Record<string, unknown>)[group.id];
      if (typeof value === "boolean") state[group.id] = value;
    }
  } catch {
    // 本地状态损坏时回退默认展开
  }

  return state;
}

export function saveSidebarGroupState(state: SidebarGroupOpenState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 存储不可用时忽略
  }
}

export function isSidebarPathActive(pathname: string, to: string): boolean {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function findSidebarGroupByPath(
  pathname: string,
): SidebarNavGroup | undefined {
  return SIDEBAR_NAV_GROUPS.find((group) =>
    group.items.some((item) => isSidebarPathActive(pathname, item.to)),
  );
}
