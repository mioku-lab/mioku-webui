import { useState } from "react";
import {
  Check,
  Download,
  LoaderCircle,
  Package,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ResourcePack } from "./types";

interface PackCardProps {
  pack: ResourcePack;
  installed: boolean;
  installing: boolean;
  onInstall: () => void;
  onUninstall: () => void;
}

export function PackCard({
  pack,
  installed,
  installing,
  onInstall,
  onUninstall,
}: PackCardProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const hasAvatar = Boolean(pack.avatar) && !avatarFailed;

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full">
            {hasAvatar ? (
              <img
                src={pack.avatar}
                alt={pack.title}
                loading="lazy"
                className="h-full w-full object-cover"
                onError={() => setAvatarFailed(true)}
              />
            ) : (
              <div className="flex h-full items-center justify-center rounded-full bg-secondary/70">
                <Package className="h-6 w-6 text-muted-foreground/40" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <CardTitle className="truncate text-base">
                {pack.title}
              </CardTitle>
              {installed && (
                <Check
                  className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-label="已下载"
                />
              )}
            </div>
          </div>
          {installed && (
            <button
              type="button"
              onClick={onUninstall}
              className="shrink-0 rounded p-1.5 text-red-500 transition hover:bg-red-500/10"
              title="删除已下载资源包"
              aria-label="删除已下载资源包"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3 pb-4">
        <p className="line-clamp-2 min-h-[2.5rem] text-sm text-muted-foreground">
          {pack.description || "暂无描述"}
        </p>

        <Button
          className="mt-auto w-full"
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
      </CardContent>
    </Card>
  );
}
