/**
 * NotificationPanel — a Popover-based notification inbox attached to
 * the Bell button in the Topbar.
 *
 * Features:
 * - Fetches real notifications from GET /api/notifications
 * - Shows live unread count badge (GET /api/notifications/unread-count)
 * - Mark individual notification as read (PATCH /api/notifications/:id/read)
 * - Mark all as read (PATCH /api/notifications/read-all)
 * - Navigates to `notification.link` on click
 * - Closes panel on outside click (Popover behaviour)
 * - Responsive on mobile and desktop
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, BellOff, Check, CheckCheck, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { notificationsService } from "@/services/resources";
import type { NotificationItem } from "@/types";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

// ── helpers ──────────────────────────────────────────────────────────────────

function relativeTime(iso?: string): string {
  if (!iso) return "";
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch {
    return "";
  }
}

// Icon colour based on notification type prefix
function typeColor(type?: string): string {
  if (!type) return "bg-muted text-muted-foreground";
  if (type.startsWith("pharmacy"))  return "bg-green-100  text-green-700";
  if (type.startsWith("invoice"))   return "bg-blue-100   text-blue-700";
  if (type.startsWith("lab"))       return "bg-cyan-100   text-cyan-700";
  if (type.startsWith("appt") || type.startsWith("appointment"))
                                    return "bg-orange-100 text-orange-700";
  if (type.startsWith("ai"))        return "bg-purple-100 text-purple-700";
  return "bg-muted text-muted-foreground";
}

function typeInitial(type?: string): string {
  if (!type) return "N";
  const map: Record<string, string> = {
    "pharmacy.dispensed": "Rx",
    "invoice.generated":  "₹",
    "lab.result":         "Lab",
    "ai.summary":         "AI",
  };
  return map[type] ?? type.slice(0, 2).toUpperCase();
}

// ── component ─────────────────────────────────────────────────────────────────

const POLL_MS = 60_000; // re-fetch unread count every minute

export function NotificationPanel() {
  const navigate = useNavigate();
  const [open, setOpen]               = useState(false);
  const [items, setItems]             = useState<NotificationItem[]>([]);
  const [unread, setUnread]           = useState(0);
  const [loading, setLoading]         = useState(false);
  const [marking, setMarking]         = useState<string | null>(null); // id being marked
  const [markingAll, setMarkingAll]   = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── fetch unread count (runs on mount + poll) ─────────────────────────────
  const fetchCount = useCallback(async () => {
    try {
      const res = await notificationsService.unreadCount();
      setUnread(res.count);
    } catch {
      // silent — badge just won't show
    }
  }, []);

  useEffect(() => {
    fetchCount();
    pollRef.current = setInterval(fetchCount, POLL_MS);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchCount]);

  // ── fetch full list when panel opens ─────────────────────────────────────
  const fetchList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await notificationsService.list({ limit: 30, page: 1 });
      setItems(res.items);
      // Also refresh unread count so badge stays in sync
      const countRes = await notificationsService.unreadCount();
      setUnread(countRes.count);
    } catch {
      setError("Could not load notifications. Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) fetchList();
  }, [open, fetchList]);

  // ── mark one read ─────────────────────────────────────────────────────────
  const handleMarkRead = async (item: NotificationItem) => {
    if (item.isRead) {
      // navigate directly if already read
      if (item.link) {
        setOpen(false);
        navigate(item.link);
      }
      return;
    }
    setMarking(item._id);
    try {
      await notificationsService.markRead(item._id);
      setItems((prev) =>
        prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
      );
      setUnread((c) => Math.max(0, c - 1));
      if (item.link) {
        setOpen(false);
        navigate(item.link);
      }
    } catch {
      toast.error("Could not mark notification as read.");
    } finally {
      setMarking(null);
    }
  };

  // ── mark all read ─────────────────────────────────────────────────────────
  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationsService.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
      toast.success("All notifications marked as read.");
    } catch {
      toast.error("Could not mark all as read.");
    } finally {
      setMarkingAll(false);
    }
  };

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-secondary text-[9px] font-bold text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[min(380px,calc(100vw-1rem))] p-0 shadow-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 && (
              <span className="rounded-full bg-secondary/15 px-2 py-0.5 text-[10px] font-bold text-secondary">
                {unread} unread
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={fetchList}
              disabled={loading}
              title="Refresh"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            </Button>
            {unread > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs"
                onClick={handleMarkAllRead}
                disabled={markingAll}
              >
                {markingAll
                  ? <Loader2 className="h-3 w-3 animate-spin" />
                  : <CheckCheck className="h-3 w-3" />}
                Mark all read
              </Button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="max-h-[420px] overflow-y-auto">
          {loading && items.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <BellOff className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">{error}</p>
              <Button size="sm" variant="outline" onClick={fetchList}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <BellOff className="h-8 w-8 text-muted-foreground/30" />
              <p className="text-sm font-medium text-muted-foreground">All caught up!</p>
              <p className="text-xs text-muted-foreground/70">No notifications yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((item) => (
                <li key={item._id}>
                  <button
                    type="button"
                    disabled={marking === item._id}
                    onClick={() => handleMarkRead(item)}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50",
                      !item.isRead && "bg-primary/[0.03]",
                      marking === item._id && "opacity-60"
                    )}
                  >
                    {/* Type dot / initials */}
                    <div
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                        typeColor(item.type)
                      )}
                    >
                      {marking === item._id
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : typeInitial(item.type)}
                    </div>

                    {/* Content */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={cn(
                            "line-clamp-1 text-sm",
                            item.isRead ? "font-normal text-foreground" : "font-semibold text-foreground"
                          )}
                        >
                          {item.title}
                        </p>
                        {!item.isRead && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-secondary" />
                        )}
                      </div>
                      {item.message && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {item.message}
                        </p>
                      )}
                      <p className="mt-1 text-[10px] text-muted-foreground/60">
                        {relativeTime(item.createdAt)}
                      </p>
                    </div>

                    {/* Read indicator */}
                    {item.isRead && (
                      <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground/30" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-border px-4 py-2.5 text-center">
            <p className="text-xs text-muted-foreground">
              Showing last {items.length} notification{items.length !== 1 ? "s" : ""}
            </p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
