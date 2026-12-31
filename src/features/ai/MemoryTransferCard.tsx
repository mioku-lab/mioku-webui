import { useRef, useState, type ChangeEvent } from "react";
import { ChevronDown, Download, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { DatasourcePickerDialog } from "@/features/plugin-config/DatasourcePickerDialog";
import {
  resolveDatasourceOption,
  type DatasourceOption,
} from "@/features/plugin-config/datasource-utils";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

type ExportFormat = "mioku" | "astrbot";

interface ImportResult {
  added: number;
  skipped: number;
  invalid: number;
  missingGroup: number;
  profiles: number;
}

interface MemoryTransferCardProps {
  groupOptions: DatasourceOption[];
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function MemoryTransferCard({ groupOptions }: MemoryTransferCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [groupId, setGroupId] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const selectedGroup = groupId
    ? resolveDatasourceOption(groupId, groupOptions, "qq_groups")
    : null;

  const exportMemories = async (format: ExportFormat) => {
    setBusy(`export-${format}`);
    try {
      const res = await apiFetch<{
        ok: boolean;
        data: unknown;
        filename: string;
      }>(`/api/ai/memory/export?format=${format}`);
      downloadJson(res.data, res.filename);
      toast.success("记忆已导出");
    } catch {
    } finally {
      setBusy(null);
    }
  };

  const importMemories = async (file: File) => {
    setBusy("import");
    try {
      const content = await file.text();
      const target = groupId.trim();
      const res = await apiFetch<{ ok: boolean; data: ImportResult }>(
        "/api/ai/memory/import",
        {
          method: "POST",
          body: JSON.stringify({
            content,
            ...(target ? { groupId: target } : {}),
          }),
        },
      );
      setResult(res.data);
      toast.success(`导入完成：新增 ${res.data.added} 条记忆`);
    } catch {
    } finally {
      setBusy(null);
    }
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void importMemories(file);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>导入导出</CardTitle>
        <CardDescription>
          导出全部群聊记忆；导入只追加快照里没有的记忆，不会清空现有记忆。支持 Mioku JSON、AstrBot/Mnemosyne JSON 导出和常见记忆格式导入。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(busy)}
            onClick={() => void exportMemories("mioku")}
          >
            {busy === "export-mioku" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            导出 Mioku 记忆
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(busy)}
            onClick={() => void exportMemories("astrbot")}
          >
            {busy === "export-astrbot" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            导出 AstrBot 格式
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="space-y-2">
            <Label htmlFor="memory-import-group">导入群聊</Label>
            <div className="flex gap-2">
              <Button
                id="memory-import-group"
                type="button"
                variant="outline"
                className="min-w-0 flex-1 justify-between"
                disabled={Boolean(busy)}
                onClick={() => setPickerOpen(true)}
              >
                <span className={cn("truncate", !groupId && "text-muted-foreground")}>
                  {selectedGroup
                    ? `${selectedGroup.label}（${selectedGroup.value}）`
                    : groupId || "选择群聊（可选）"}
                </span>
                <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-70" />
              </Button>
              {groupId ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={Boolean(busy)}
                  aria-label="清除群聊"
                  onClick={() => setGroupId("")}
                >
                  <X className="h-4 w-4" />
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              来源里没有群号时导入到这个群；不选则只导入带群号的记忆
            </p>
          </div>
          <Button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => fileInputRef.current?.click()}
          >
            {busy === "import" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-2 h-4 w-4" />
            )}
            选择文件导入
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.jsonl,.txt,application/json"
            className="hidden"
            onChange={handleFile}
          />
        </div>
        {result ? (
          <p className="rounded-md border bg-secondary/40 px-3 py-2 text-sm text-muted-foreground">
            新增 {result.added} 条，跳过重复 {result.skipped} 条，缺少群号{" "}
            {result.missingGroup} 条
            {result.invalid > 0 ? `，无效 ${result.invalid} 条` : ""}
            {result.profiles > 0 ? `，轮廓 ${result.profiles} 个` : ""}
          </p>
        ) : null}
      </CardContent>
      <DatasourcePickerDialog
        open={pickerOpen}
        title="选择导入群聊"
        source="qq_groups"
        options={groupOptions}
        multiple={false}
        value={groupId}
        onClose={() => setPickerOpen(false)}
        onChange={(value) => {
          setGroupId(
            Array.isArray(value) ? String(value[0] ?? "") : String(value ?? ""),
          );
          setPickerOpen(false);
        }}
      />
    </Card>
  );
}
