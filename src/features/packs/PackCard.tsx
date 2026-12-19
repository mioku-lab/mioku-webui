import { useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  LoaderCircle,
  Package,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { PackKind, ResourcePack } from "./types";

const kindLabels: Record<PackKind, string> = {
  persona: "人格卡",
  sticker: "表情包",
};

function formatSize(bytes: number): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

interface PackCardProps {
  pack: ResourcePack;
  installed: boolean;
  installing: boolean;
  sourceRepo: string;
  onInstall: () => void;
  onUninstall: () => void;
}

export function PackCard({
  pack,
  installed,
  installing,
  sourceRepo,
  onInstall,
  onUninstall,
}: PackCardProps) {
  const [coverFailed, setCoverFailed] = useState(false);
  const hasCover = Boolean(pack.cover) && !coverFailed;
  const size = formatSize(pack.size);

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="relative h-36 bg-secondary/50">
        {hasCover ? (
          <img
            src={pack.cover}
            alt={pack.title}
            loading="lazy"
            className="h-full w-full object-cover"
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Package className="h-10 w-10 text-muted-foreground/40" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge
            className={cn(
              "border-transparent text-white shadow-sm",
              pack.kind === "persona"
                ? "bg-emerald-600/90"
                : "bg-sky-600/90",
            )}
          >
            {kindLabels[pack.kind]}
          </Badge>
          <Badge className="border-transparent bg-black/55 text-white shadow-sm">
            v{pack.version}
          </Badge>
        </div>
      </div>

      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base">{pack.title}</CardTitle>
          {installed && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              已下载
            </span>
          )}
        </div>
        <CardDescription className="truncate font-mono text-[11px]">
          {pack.id}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3 pb-4">
        <p className="line-clamp-2 min-h-[2.5rem] text-sm text-muted-foreground">
          {pack.description || "暂无描述"}
        </p>

        {pack.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {pack.tags.slice(0, 4).map((tag) => (
              <Badge key={tag}>{tag}</Badge>
            ))}
          </div>
        )}

        <div className="mt-auto space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span className="truncate">
              {pack.sourceName}
              {pack.license ? ` · ${pack.license}` : ""}
              {size ? ` · ${size}` : ""}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {sourceRepo && (
                <a
                  href={sourceRepo}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded p-1 transition hover:bg-secondary hover:text-foreground"
                  title="打开源仓库"
                  aria-label="打开源仓库"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {installed && (
                <>
                  <span className="mx-1 h-3 w-px bg-border" />
                  <button
                    type="button"
                    onClick={onUninstall}
                    className="rounded p-1 text-red-500 transition hover:bg-red-500/10"
                    title="删除已下载资源包"
                    aria-label="删除已下载资源包"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          <Button
            className="w-full"
            variant={installed ? "outline" : "default"}
            onClick={onInstall}
            disabled={installed || installing}
          >
            {installing ? (
              <>
                <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
                下载中
              </>
            ) : installed ? (
              <>
                <Check className="mr-1.5 h-4 w-4" />
                已下载
              </>
            ) : (
              <>
                <Download className="mr-1.5 h-4 w-4" />
                下载
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
