/**
 * Finds the element a tour step points at.
 *
 * 📍 src/features/tour/lib/resolve-tour-element.ts
 *
 * A sidebar row inside a collapsed workspace is not in the DOM. Instead of
 * opening the dropdown behind the user's back, the step points at that
 * workspace's header (`data-tour-id="group:<id>"`), which is always visible.
 */

import { NAV_ITEMS } from "@/lib/nav-config";

/** `data-tour-id` of a workspace's dropdown header in the sidebar. */
export function groupTourId(groupId: string): string {
  return `group:${groupId}`;
}

export function resolveTourElement(tourId: string): Element | null {
  const direct = document.querySelector(`[data-tour-id="${tourId}"]`);
  if (direct) return direct;

  const group = NAV_ITEMS.find((item) => item.id === tourId)?.group;
  return group
    ? document.querySelector(`[data-tour-id="${groupTourId(group)}"]`)
    : null;
}
