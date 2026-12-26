import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Database,
  LoaderCircle,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTopbar } from "@/components/layout/TopbarContext";
import { confirm } from "@/components/ui/confirm";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { PackCard } from "./PackCard";
import { SourceManagerDialog } from "./SourceManagerDialog";
import type {
  InstalledPack,
  PackCatalog,
  PackKind,
  PackSource,
  ResourcePack,
} from "./types";

type KindFilter = "all" | PackKind;

const kindOptions: Array<{ key: KindFilter; label: string }> = [
  { key: "all", label: "全部" },
  { key: "persona", label: "人格卡" },
  { key: "sticker", label: "表情包" },
];

function packKey(pack: {
  sourceId: string;
  kind: PackKind;
  id: string;
}): string {
  return `${pack.sourceId}|${pack.kind}|${pack.id}`;
}

export function ResourcePacksPage() {
  const { setLeftContent, setRightContent } = useTopbar();
  const [sources, setSources] = useState<PackSource[]>([]);
  const [catalog, setCatalog] = useState<PackCatalog>({
    packs: [],
    errors: [],
  });
  const [installed, setInstalled] = useState<InstalledPack[]>([]);
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [loadingPacks, setLoadingPacks] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sourceDialogOpen, setSourceDialogOpen] = useState(false);
  const [installingKeys, setInstallingKeys] = useState<Set<string>>(
    () => new Set(),
  );

  const loadSources = useCallback(async () => {
    try {
      const res = await apiFetch<{ ok: true; data: PackSource[] }>(
        "/api/packs/sources",
      );
      setSources(res.data || []);
    } catch {
      // apiFetch 已经提示错误
    }
  }, []);

  const loadInstalled = useCallback(async () => {
    try {
      const res = await apiFetch<{ ok: true; data: InstalledPack[] }>(
        "/api/packs/installed",
      );
      setInstalled(res.data || []);
    } catch {
      // apiFetch 已经提示错误
    }
  }, []);

  const loadCatalog = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    else setLoadingPacks(true);
    try {
      const res = await apiFetch<{ ok: true; data: PackCatalog }>(
        `/api/packs/catalog${force ? "?refresh=1" : ""}`,
      );
      setCatalog(res.data || { packs: [], errors: [] });
    } catch {
      // apiFetch 已经提示错误
    } finally {
      setLoadingPacks(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSources();
    void loadInstalled();
    void loadCatalog(false);
  }, [loadCatalog, loadInstalled, loadSources]);

  useEffect(() => {
    const chipClass = (active: boolean) =>
      `topbar-chip rounded-full border px-3 py-1.5 text-xs ${
        active
          ? "border-transparent bg-primary text-primary-foreground shadow-md"
          : "border-transparent bg-secondary text-secondary-foreground"
      }`;

    setLeftContent(
      <div className="flex items-center gap-2 whitespace-nowrap">
        {kindOptions.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => setKindFilter(option.key)}
            className={chipClass(kindFilter === option.key)}
          >
            {option.label}
          </button>
        ))}
      </div>,
    );
    setRightContent(
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSourceDialogOpen(true)}
        >
          <Database className="h-4 w-4 sm:mr-1" />
          <span className="hidden sm:inline">源仓库</span>
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void loadCatalog(true)}
          disabled={loadingPacks || refreshing}
          title="刷新资源包"
          aria-label="刷新资源包"
        >
          <RefreshCw
            className={`h-4 w-4 ${loadingPacks || refreshing ? "animate-spin" : ""}`}
          />
        </Button>
      </div>,
    );

    return () => {
      setLeftContent(null);
      setRightContent(null);
    };
  }, [
    kindFilter,
    loadCatalog,
    loadingPacks,
    refreshing,
    setLeftContent,
    setRightContent,
  ]);

  const installedByPack = useMemo(() => {
    const latest = new Map<string, InstalledPack>();
    for (const pack of installed) {
      const key = packKey(pack);
      const current = latest.get(key);
      if (!current || pack.installedAt > current.installedAt) {
        latest.set(key, pack);
      }
    }
    return latest;
  }, [installed]);
  const query = searchInput.trim().toLowerCase();
  const filteredPacks = useMemo(() => {
    return catalog.packs.filter((pack) => {
      if (kindFilter !== "all" && pack.kind !== kindFilter) return false;
      if (!query) return true;
      return [pack.title, pack.id, pack.description, pack.sourceName, ...pack.tags]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [catalog.packs, kindFilter, query]);

  const install = async (pack: ResourcePack, updating = false) => {
    const key = packKey(pack);
    setInstallingKeys((prev) => new Set(prev).add(key));
    try {
      const res = await apiFetch<{
        ok: true;
        data: { alreadyInstalled: boolean; pack: InstalledPack };
      }>("/api/packs/install", {
        method: "POST",
        body: JSON.stringify({
          sourceId: pack.sourceId,
          id: pack.id,
          version: pack.version,
        }),
      });
      await loadInstalled();
      toast.success(
        res.data.alreadyInstalled
          ? `${pack.title} 已经下载过了`
          : updating
            ? `已更新 ${pack.title}`
            : `已下载 ${pack.title}`,
      );
    } catch {
      // apiFetch 已经提示错误
    } finally {
      setInstallingKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const uninstall = async (pack: ResourcePack, installedPack: InstalledPack) => {
    const ok = await confirm({
      title: "删除已下载的资源包",
      message: `确认删除 ${pack.title} v${installedPack.version}？`,
      confirmText: "删除",
      cancelText: "取消",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await apiFetch("/api/packs/uninstall", {
        method: "POST",
        body: JSON.stringify({
          sourceId: pack.sourceId,
          kind: pack.kind,
          id: pack.id,
          version: installedPack.version,
        }),
      });
      await loadInstalled();
      toast.success(`已删除 ${pack.title}`);
    } catch {
      // apiFetch 已经提示错误
    }
  };

  const handleSourcesChanged = useCallback(async () => {
    await loadSources();
    await loadCatalog(true);
  }, [loadCatalog, loadSources]);

  return (
    <div className="space-y-4 animate-soft-pop">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="搜索名字或简介..."
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          className="pl-9 pr-10"
        />
        {searchInput && (
          <button
            type="button"
            aria-label="清除搜索"
            onClick={() => setSearchInput("")}
            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {catalog.errors.length > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 font-medium text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            部分资源包源读取失败
          </div>
          <div className="mt-2 space-y-1 text-xs text-amber-700/90 dark:text-amber-300/90">
            {catalog.errors.map((error) => (
              <p key={error.sourceId} className="break-all">
                {error.sourceName}：{error.message}
              </p>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        共 {filteredPacks.length} 个资源包，{sources.length} 个来源。
      </p>

      {loadingPacks ? (
        <div className="flex items-center gap-2 rounded-lg border px-4 py-8 text-sm text-muted-foreground">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          正在读取资源包索引...
        </div>
      ) : filteredPacks.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredPacks.map((pack) => {
            const key = packKey(pack);
            const installedPack = installedByPack.get(key);
            return (
              <PackCard
                key={key}
                pack={pack}
                installed={installedPack}
                installing={installingKeys.has(key)}
                onInstall={() => void install(pack)}
                onUpdate={() => void install(pack, true)}
                onUninstall={() =>
                  installedPack && void uninstall(pack, installedPack)
                }
              />
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-12 text-sm text-muted-foreground">
          <p>
            {catalog.packs.length === 0
              ? "还没有可用的资源包。先添加一个资源包源，或检查上面的来源地址。"
              : "没有匹配的资源包"}
          </p>
          {(query || kindFilter !== "all") && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSearchInput("");
                setKindFilter("all");
              }}
            >
              清除筛选
            </Button>
          )}
        </div>
      )}

      <SourceManagerDialog
        open={sourceDialogOpen}
        sources={sources}
        onClose={() => setSourceDialogOpen(false)}
        onChanged={handleSourcesChanged}
      />
    </div>
  );
}
