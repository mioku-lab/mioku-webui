import { NavLink, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  findSidebarGroupByPath,
  SIDEBAR_NAV_GROUPS,
  type SidebarGroupOpenState,
} from "./sidebar-nav-config";

interface SidebarNavProps {
  openGroups: SidebarGroupOpenState;
  onToggleGroup: (groupId: string) => void;
  onNavigate?: () => void;
}

export function SidebarNav({
  openGroups,
  onToggleGroup,
  onNavigate,
}: SidebarNavProps) {
  const { pathname } = useLocation();
  const activeGroup = findSidebarGroupByPath(pathname);

  return (
    <nav aria-label="主导航" className="space-y-3">
      {SIDEBAR_NAV_GROUPS.map((group) => {
        const open = openGroups[group.id] ?? true;
        const groupIsActive = activeGroup?.id === group.id;

        return (
          <div key={group.id}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`sidebar-group-${group.id}`}
              onClick={() => onToggleGroup(group.id)}
              className={cn(
                "group flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                !open && groupIsActive && "text-primary",
              )}
            >
              <span>{group.label}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none",
                  !open && "-rotate-90",
                )}
              />
            </button>
            <div
              id={`sidebar-group-${group.id}`}
              className={cn(
                "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
                open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div
                className="overflow-hidden"
                inert={!open}
                aria-hidden={!open}
              >
                <div className="space-y-1 pt-1">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/"}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          "block rounded-md px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "hover:bg-secondary",
                        )
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
