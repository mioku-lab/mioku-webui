import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ExternalLink,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/input";
import { confirm } from "@/components/ui/confirm";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import type { PackSource } from "./types";

const EMPTY_FORM = {
  name: "",
  repo: "",
  indexUrl: "",
  mirror: "",
};

interface SourceManagerDialogProps {
  open: boolean;
  sources: PackSource[];
  onClose: () => void;
  onChanged: () => void | Promise<void>;
}

export function SourceManagerDialog({
  open,
  sources,
  onClose,
  onChanged,
}: SourceManagerDialogProps) {
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const resetForm = () => {
    setEditingId("");
    setForm(EMPTY_FORM);
  };

  useEffect(() => {
    if (!open) resetForm();
  }, [open]);

  const edit = (source: PackSource) => {
    setEditingId(source.id);
    setForm({
      name: source.name,
      repo: source.repo,
      indexUrl: source.indexUrl,
      mirror: source.mirror,
    });
    window.requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.repo.trim() && !form.indexUrl.trim()) {
      toast.warning("填写 GitHub 仓库地址或索引地址");
      return;
    }
    setSaving(true);
    try {
      await apiFetch(
        editingId
          ? `/api/packs/sources/${encodeURIComponent(editingId)}`
          : "/api/packs/sources",
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify(form),
        },
      );
      toast.success(editingId ? "资源包源已更新" : "资源包源已添加");
      resetForm();
      await onChanged();
    } catch {
      // apiFetch 已经提示错误
    } finally {
      setSaving(false);
    }
  };

  const remove = async (source: PackSource) => {
    const ok = await confirm({
      title: "删除资源包源",
      message: `确认删除「${source.name}」？已下载的资源包不会被删除。`,
      confirmText: "删除",
      cancelText: "取消",
      variant: "danger",
    });
    if (!ok) return;
    setRemovingId(source.id);
    try {
      await apiFetch(`/api/packs/sources/${encodeURIComponent(source.id)}`, {
        method: "DELETE",
      });
      toast.success("资源包源已删除");
      if (editingId === source.id) resetForm();
      await onChanged();
    } catch {
      // apiFetch 已经提示错误
    } finally {
      setRemovingId("");
    }
  };

  return (
    <Dialog
      open={open}
      title="资源包源仓库"
      description="填写仓库地址，或直接填写带有索引 JSON 的地址。"
      onClose={onClose}
      className="max-w-2xl"
    >
      <div className="-mx-1 max-h-[68vh] space-y-5 overflow-y-auto px-1">
        <div className="space-y-2">
          {sources.length === 0 && (
            <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
              还没有配置资源包源。
            </p>
          )}
          {sources.map((source) => (
            <div key={source.id} className="rounded-lg border px-3 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">
                      {source.name}
                    </span>
                    {source.builtin && (
                      <Badge className="bg-primary/10 text-primary">官方</Badge>
                    )}
                  </div>
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    {source.repo || "未填写仓库地址"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {source.repo && (
                    <a
                      href={source.repo}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-md p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                      title="打开仓库"
                      aria-label="打开仓库"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => edit(source)}
                    className="rounded-md p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                    title="编辑"
                    aria-label="编辑"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(source)}
                    disabled={removingId === source.id}
                    className="rounded-md p-1.5 text-muted-foreground transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
                    title="删除"
                    aria-label="删除"
                  >
                    {removingId === source.id ? (
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <p className="mt-2 break-all font-mono text-[11px] text-muted-foreground">
                {source.indexUrl}
              </p>
              {source.mirror && (
                <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">
                  下载代理：{source.mirror}
                </p>
              )}
            </div>
          ))}
        </div>

        <form
          ref={formRef}
          onSubmit={save}
          className="scroll-mt-2 space-y-3 border-t pt-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium">
              {editingId ? "编辑资源包源" : "添加资源包源"}
            </h4>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                取消编辑
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs text-muted-foreground">
              名称
              <Input
                value={form.name}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, name: event.target.value }))
                }
                placeholder="例如：朋友的资源库"
              />
            </label>
            <label className="space-y-1.5 text-xs text-muted-foreground">
              GitHub 仓库地址
              <Input
                value={form.repo}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, repo: event.target.value }))
                }
                placeholder="https://github.com/owner/repo"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-xs text-muted-foreground">
            索引地址（可选）
            <Input
              value={form.indexUrl}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, indexUrl: event.target.value }))
              }
              placeholder="留空时使用 releases/latest/download/index.json"
            />
          </label>

          <label className="block space-y-1.5 text-xs text-muted-foreground">
            GitHub 下载代理（可选）
            <Input
              value={form.mirror}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, mirror: event.target.value }))
              }
              placeholder="https://gh-proxy.com/"
            />
          </label>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            代理只用于 github.com 和 raw.githubusercontent.com 地址，失败时会回退直连。
            索引可以指向任意你能访问的 HTTP 地址。
            <a
              href="https://mioku.top/guide/resource-packs"
              target="_blank"
              rel="noreferrer"
              className="ml-1 text-primary hover:underline"
            >
              仓库结构和索引格式
            </a>
          </p>

          <div className="flex justify-end gap-2">
            {editingId && (
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                disabled={saving}
              >
                取消
              </Button>
            )}
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
                  保存中
                </>
              ) : editingId ? (
                "保存修改"
              ) : (
                <>
                  <Plus className="mr-1.5 h-4 w-4" />
                  添加源
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
