import { useEffect } from "react";

/**
 * Warns users of unsaved changes when they close or refresh the tab, or follow a
 * link inside the app (which fires no beforeunload).
 *
 * shortcut: the browser's Back button and router.push aren't covered; Next.js has
 * no way to block them yet.
 *
 * @param shouldBlock - When true, shows browser warning before tab close/refresh/navigation
 * @param message - The message displayed in the confirmation dialog
 *
 * @example
 * const [isDirty, setIsDirty] = useState(false);
 * useNavigationGuard(isDirty, "You have unsaved changes. Are you sure you want to leave?");
 */
function useNavigationGuard(
  shouldBlock: boolean,
  message: string = "You have unsaved changes. Are you sure you want to leave?",
): void {
  useEffect(() => {
    if (!shouldBlock) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = message;
      return message;
    };

    // Capture phase, so it runs before the router's own click handler.
    const handleClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      const opensElsewhere =
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        (link.target && link.target !== "_self") ||
        link.hasAttribute("download") ||
        // Another site is a full page load: beforeunload asks.
        link.origin !== window.location.origin;
      const samePage =
        link.pathname === window.location.pathname &&
        link.search === window.location.search;
      if (opensElsewhere || samePage || window.confirm(message)) return;
      event.preventDefault();
      event.stopPropagation();
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleClick, true);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [shouldBlock, message]);
}

export { useNavigationGuard };
export default useNavigationGuard;
