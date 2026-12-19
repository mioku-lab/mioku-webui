import { useCallback, useEffect, useRef, useState } from "react";
import {
  findSidebarGroupByPath,
  loadSidebarGroupState,
  saveSidebarGroupState,
  type SidebarGroupOpenState,
} from "./sidebar-nav-config";

export function useSidebarGroups(pathname: string) {
  const [openGroups, setOpenGroups] = useState<SidebarGroupOpenState>(
    loadSidebarGroupState,
  );
  const previousPathRef = useRef(pathname);

  useEffect(() => {
    saveSidebarGroupState(openGroups);
  }, [openGroups]);

  useEffect(() => {
    if (previousPathRef.current === pathname) return;
    previousPathRef.current = pathname;

    const group = findSidebarGroupByPath(pathname);
    if (!group) return;

    setOpenGroups((current) => {
      if (current[group.id] ?? true) return current;
      return { ...current, [group.id]: true };
    });
  }, [pathname]);

  const toggleGroup = useCallback((groupId: string) => {
    setOpenGroups((current) => ({
      ...current,
      [groupId]: !(current[groupId] ?? true),
    }));
  }, []);

  return { openGroups, toggleGroup };
}
