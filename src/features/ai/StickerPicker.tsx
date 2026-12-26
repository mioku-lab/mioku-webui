import { useMemo, useRef, useState } from "react";
import {
  Check,
  FolderPlus,
  Images,
  LoaderCircle,
  Search,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/input";
import { apiFetch, apiForm } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export type StickerOption = {
  id: string;
  character: string;
  label: string;
  url: string;
  folder: string;
  selectionKey: string;
};

type StickerPickerProps = {
  options: StickerOption[];
  characterFolders: string[];
  selectionFolders: string[];
  disabled?: boolean;
  onReload: () => Promise<void>;
  onImported: (selectionKey: string) => void;
  onSelectionFoldersChange: (folders: string[]) => void;
};

interface StickerGroup {
  key: string;
  label: string;
  options: StickerOption[];
  characters: string[];
}

function selectionKeyOf(option: StickerOption): string {
  return option.selectionKey || option.folder || option.character;
}

function groupLabel(key: string): string {
  const match = key.match(/^pack-(.+)-[0-9a-f]{8}$/);
  return match ? `资源包 ${match[1]}` : key.replace(/\//g, " / ");
}

function buildGroups(options: StickerOption[]): StickerGroup[] {
  const map = new Map<string, StickerGroup>();
  for (const option of options) {
    const key = selectionKeyOf(option);
    let group = map.get(key);
    if (!group) {
      group = { key, label: groupLabel(key), options: [], characters: [] };
      map.set(key, group);
    }
    group.options.push(option);
    if (!group.characters.includes(option.character)) {
      group.characters.push(option.character);
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    a.label.localeCompare(b.label),
  );
}

export function StickerPicker({
  options,
  characterFolders,
  selectionFolders,
  disabled = false,
  onReload,
  onImported,
  onSelectionFoldersChange,
}: StickerPickerProps) {
  const [query, setQuery] = useState("");
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importFolder, setImportFolder] = useState("");
  const [importFiles, setImportFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const groups = useMemo(() => buildGroups(options), [options]);
  const allKeys = useMemo(() => groups.map((group) => group.key), [groups]);
  const enabledKeys = useMemo(
    () => new Set(selectionFolders.length > 0 ? selectionFolders : allKeys),
    [selectionFolders, allKeys],
  );
  const visibleGroups = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return groups;
    return groups.filter((group) =>
      [
        group.label,
        group.key,
        ...group.characters,
        ...group.options.map((option) => option.label),
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [groups, query]);
  const selectedVisibleCount = visibleGroups.filter((group) =>
    enabledKeys.has(group.key),
  ).length;

  const toggleGroup = (key: string) => {
    const current = new Set(allKeys.filter((item) => enabledKeys.has(item)));
    if (current.has(key)) {
      if (current.size === 1) return;
      current.delete(key);
    } else {
      current.add(key);
    }
    const ordered = allKeys.filter((item) => current.has(item));
    onSelectionFoldersChange(
      ordered.length === allKeys.length ? [] : ordered,
    );
  };

  const openImport = () => {
    setImportFolder(characterFolders[0] ?? "");
    setImportFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setImportOpen(true);
  };

  const openNewFolder = () => {
    setNewFolderName("");
    setNewFolderOpen(true);
  };

  const createFolder = async () => {
    const name = newFolderName.trim();
    if (!name || busy) return;
    setBusy(true);
    try {
      await apiFetch("/api/meme/folders", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      toast.success(`已新建文件夹 ${name}`);
      setNewFolderOpen(false);
      await onReload();
    } catch {
      // apiFetch 已经提示错误
    } finally {
      setBusy(false);
    }
  };

  const uploadFiles = async () => {
    const character = importFolder.trim();
    if (!character || importFiles.length === 0 || busy) return;
    setBusy(true);
    const uploadedIds: string[] = [];
    try {
      for (const file of importFiles) {
        const form = new FormData();
        form.append("character", character);
        form.append("emotion", "default");
        form.append("file", file);
        const res = await apiForm<{ ok: true; path: string }>(
          "/api/meme/upload",
          form,
        );
        const id = String(res.path || "").replace(/^data\/chat\/meme\//, "");
        if (id) uploadedIds.push(id);
      }
      toast.success(`已导入 ${uploadedIds.length} 张表情`);
      setImportOpen(false);
      setImportFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      toast.error(
        error instanceof Error ? `导入失败：${error.message}` : "导入失败",
      );
    } finally {
      await onReload().catch(() => {});
      if (uploadedIds.length > 0) onImported(`${character}/default`);
      setBusy(false);
    }
  };

  const renderImportDialog = () => (
    <Dialog
      open={importOpen}
      title="导入表情"
      description="图片会放到所选角色文件夹的 default 子目录里，按整个文件夹启用。"
      onClose={() => {
        if (!busy) setImportOpen(false);
      }}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => setImportOpen(false)}
          >
            取消
          </Button>
          <Button
            type="button"
            disabled={busy || !importFolder.trim() || importFiles.length === 0}
            onClick={() => void uploadFiles()}
          >
            {busy ? (
              <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-1.5 h-4 w-4" />
            )}
            导入
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input
          list="sticker-folder-options"
          value={importFolder}
          placeholder="角色文件夹，例如 千早爱音"
          onChange={(event) => setImportFolder(event.target.value)}
        />
        <datalist id="sticker-folder-options">
          {characterFolders.map((folder) => (
            <option key={folder} value={folder} />
          ))}
        </datalist>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/gif,image/webp"
          className="hidden"
          onChange={(event) =>
            setImportFiles(Array.from(event.target.files ?? []))
          }
        />
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            <Images className="mr-1.5 h-4 w-4" />
            选择图片
          </Button>
          <span className="truncate text-xs text-muted-foreground">
            {importFiles.length > 0
              ? `已选择 ${importFiles.length} 张`
              : "支持 PNG、JPG、GIF、WebP"}
          </span>
        </div>
      </div>
    </Dialog>
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" onClick={openImport}>
          <Upload className="mr-1.5 h-4 w-4" />
          导入表情
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={openNewFolder}
        >
          <FolderPlus className="mr-1.5 h-4 w-4" />
          新建文件夹
        </Button>
        <span className="text-xs text-muted-foreground">
          data/chat/meme 下的角色目录
        </span>
      </div>

      {options.length === 0 && characterFolders.length === 0 ? (
        <div className="flex min-h-48 flex-col items-center justify-center border-y py-10 text-center">
          <Images className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">目录中还没有表情包</p>
          <p className="mt-1 text-xs text-muted-foreground">
            下载表情包资源包，或导入自己的表情图片
          </p>
        </div>
      ) : (
        <div
          className={cn("space-y-5", disabled && "pointer-events-none opacity-55")}
        >
          <section className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold">可发送表情资源包</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  当前范围已选 {selectedVisibleCount} / {visibleGroups.length}{" "}
                  个文件夹，一个文件夹即一个勾选单位
                </p>
              </div>
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1 sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className="pl-9"
                    placeholder="搜索资源包或角色"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onSelectionFoldersChange([])}
                  disabled={selectionFolders.length === 0}
                >
                  全部使用
                </Button>
              </div>
            </div>

            {visibleGroups.length === 0 ? (
              <div className="border-y py-10 text-center text-sm text-muted-foreground">
                {groups.length === 0
                  ? "文件夹里还没有表情，先导入几张"
                  : "没有匹配的表情包"}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {visibleGroups.map((group) => {
                  const selected = enabledKeys.has(group.key);
                  const preview = group.options[0];
                  return (
                    <button
                      key={group.key}
                      type="button"
                      aria-pressed={selected}
                      className={cn(
                        "group overflow-hidden rounded-md border bg-card text-left transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.98]",
                        selected
                          ? "border-primary/60 shadow-sm"
                          : "border-border hover:border-primary/35",
                      )}
                      onClick={() => toggleGroup(group.key)}
                    >
                      <div className="relative aspect-square overflow-hidden bg-muted">
                        {preview ? (
                          <img
                            src={preview.url}
                            alt={group.label}
                            loading="lazy"
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center">
                            <Images className="h-8 w-8 text-muted-foreground/40" />
                          </div>
                        )}
                        <span
                          className={cn(
                            "absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border shadow-sm",
                            selected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card/90 text-transparent",
                          )}
                        >
                          <Check className="h-4 w-4" />
                        </span>
                        <span className="absolute bottom-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[11px] text-white">
                          {group.options.length} 张
                        </span>
                      </div>
                      <div className="min-w-0 border-t px-3 py-2.5">
                        <p
                          className="truncate text-xs font-medium"
                          title={group.label}
                        >
                          {group.label}
                        </p>
                        <p
                          className="mt-1 truncate text-[11px] text-muted-foreground"
                          title={group.characters.join("、")}
                        >
                          {group.characters.join("、")}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <Dialog
        open={newFolderOpen}
        title="新建文件夹"
        description="会在 data/chat/meme 下创建一个角色文件夹。"
        onClose={() => {
          if (!busy) setNewFolderOpen(false);
        }}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setNewFolderOpen(false)}
            >
              取消
            </Button>
            <Button
              type="button"
              disabled={busy || !newFolderName.trim()}
              onClick={() => void createFolder()}
            >
              {busy ? (
                <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <FolderPlus className="mr-1.5 h-4 w-4" />
              )}
              新建
            </Button>
          </>
        }
      >
        <Input
          autoFocus
          value={newFolderName}
          maxLength={80}
          placeholder="角色文件夹名称"
          onChange={(event) => setNewFolderName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void createFolder();
            }
          }}
        />
      </Dialog>

      {renderImportDialog()}
    </>
  );
}
