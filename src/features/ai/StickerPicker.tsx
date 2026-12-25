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
};

type StickerPickerProps = {
  options: StickerOption[];
  folders: string[];
  characters: string[];
  stickers: string[];
  disabled?: boolean;
  onReload: () => Promise<void>;
  onImported: (character: string, stickerIds: string[]) => void;
  onCharactersChange: (characters: string[]) => void;
  onStickersChange: (stickers: string[]) => void;
};

export function StickerPicker({
  options,
  folders,
  characters,
  stickers,
  disabled = false,
  onReload,
  onImported,
  onCharactersChange,
  onStickersChange,
}: StickerPickerProps) {
  const [query, setQuery] = useState("");
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importFolder, setImportFolder] = useState("");
  const [importFiles, setImportFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allCharacters = useMemo(
    () =>
      Array.from(
        new Set([
          ...folders,
          ...options.map((item) => item.character),
        ]),
      ).sort(),
    [folders, options],
  );
  const enabledCharacters = useMemo(
    () => new Set(characters.length > 0 ? characters : allCharacters),
    [allCharacters, characters],
  );
  const selectedStickers = useMemo(() => {
    const available = new Set(options.map((item) => item.id));
    return new Set(
      stickers.length > 0
        ? stickers.filter((item) => available.has(item))
        : available,
    );
  }, [options, stickers]);
  const visibleOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return options.filter((item) => {
      if (!enabledCharacters.has(item.character)) return false;
      if (!normalizedQuery) return true;
      return `${item.character} ${item.label}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [enabledCharacters, options, query]);

  const selectedVisibleCount = visibleOptions.filter((item) =>
    selectedStickers.has(item.id),
  ).length;

  const toggleCharacter = (character: string) => {
    const next = new Set(enabledCharacters);
    if (next.has(character)) {
      if (next.size === 1) return;
      next.delete(character);
    } else {
      next.add(character);
    }
    const ordered = allCharacters.filter((item) => next.has(item));
    onCharactersChange(ordered.length === allCharacters.length ? [] : ordered);
  };

  const toggleSticker = (id: string) => {
    const next = new Set(selectedStickers);
    if (next.has(id)) {
      if (next.size === 1) return;
      next.delete(id);
    } else {
      next.add(id);
    }
    const ordered = options
      .map((item) => item.id)
      .filter((item) => next.has(item));
    onStickersChange(ordered.length === options.length ? [] : ordered);
  };

  const openImport = () => {
    setImportFolder(folders[0] ?? "");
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
      if (uploadedIds.length > 0) onImported(character, uploadedIds);
      await onReload().catch(() => {});
      setBusy(false);
    }
  };

  const renderImportDialog = () => (
    <Dialog
      open={importOpen}
      title="导入表情"
      description="图片会放到所选角色文件夹的 default 子目录里，文件名作为表情标签。"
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
          {folders.map((folder) => (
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

      {options.length === 0 && folders.length === 0 ? (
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
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">角色范围</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {characters.length === 0
                    ? "全部角色"
                    : `${characters.length} 个角色`}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={characters.length === 0}
                onClick={() => onCharactersChange([])}
              >
                全部角色
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {allCharacters.map((character) => {
                const selected = enabledCharacters.has(character);
                const count = options.filter(
                  (item) => item.character === character,
                ).length;
                return (
                  <label
                    key={character}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors duration-150",
                      selected
                        ? "border-primary/50 bg-secondary text-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <input
                      className="form-checkbox"
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleCharacter(character)}
                    />
                    <span className="font-medium">{character}</span>
                    <span className="text-xs text-muted-foreground">
                      {count}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="space-y-3 border-t pt-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold">可发送表情</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  当前范围已选 {selectedVisibleCount} / {visibleOptions.length}
                </p>
              </div>
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1 sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className="pl-9"
                    placeholder="搜索角色或标签"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onStickersChange([])}
                  disabled={stickers.length === 0}
                >
                  全部使用
                </Button>
              </div>
            </div>

            {visibleOptions.length === 0 ? (
              <div className="border-y py-10 text-center text-sm text-muted-foreground">
                {options.length === 0
                  ? "文件夹里还没有表情，先导入几张"
                  : "没有匹配的表情包"}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {visibleOptions.map((item) => {
                  const selected = selectedStickers.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      className={cn(
                        "group overflow-hidden rounded-md border bg-card text-left transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.98]",
                        selected
                          ? "border-primary/60 shadow-sm"
                          : "border-border hover:border-primary/35",
                      )}
                      onClick={() => toggleSticker(item.id)}
                    >
                      <div className="relative aspect-square overflow-hidden bg-muted">
                        <img
                          src={item.url}
                          alt={item.label}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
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
                      </div>
                      <div className="min-w-0 border-t px-3 py-2.5">
                        <p
                          className="truncate text-xs font-medium"
                          title={item.label}
                        >
                          {item.label}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-muted-foreground">
                          {item.character}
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
