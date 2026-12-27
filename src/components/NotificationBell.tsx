import { useState } from "react";
import { Bell, BellRing, CheckCheck, Stethoscope, Pill, Truck, Calendar, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useNotifications } from "@/hooks/use-notifications";
import {
  getNotificationPermission,
  isSoundEnabled,
  playNotificationChime,
  requestBrowserNotificationPermission,
  setSoundEnabled,
} from "@/lib/notificationSound";
import { formatDistanceToNow } from "date-fns";

interface NotificationBellProps {
  userId: string | undefined;
}

const NotificationBell = ({ userId }: NotificationBellProps) => {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications(userId);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [permission, setPermission] = useState(() => getNotificationPermission());

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) {
      playNotificationChime("message");
    }
  };

  const handleEnablePhoneAlerts = async () => {
    const result = await requestBrowserNotificationPermission();
    setPermission(result);
    if (result === "granted") {
      playNotificationChime("alert");
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "consultation":
        return <Stethoscope size={16} strokeWidth={1.5} className="text-muted-foreground" />;
      case "prescription":
        return <Pill size={16} strokeWidth={1.5} className="text-muted-foreground" />;
      case "delivery":
        return <Truck size={16} strokeWidth={1.5} className="text-muted-foreground" />;
      case "appointment":
        return <Calendar size={16} strokeWidth={1.5} className="text-muted-foreground" />;
      default:
        return <Bell size={16} strokeWidth={1.5} className="text-muted-foreground" />;
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-lg" aria-label="Notifications">
          <Bell size={18} strokeWidth={1.6} className="text-secondary-foreground" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-medium text-primary-foreground tabular-nums">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80 rounded-xl border border-border" align="end">
        <DropdownMenuLabel className="flex items-center justify-between gap-2 text-sm font-medium">
          <span>Notifications</span>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
              onClick={handleToggleSound}
              title={soundOn ? "Mute notification sound" : "Turn on notification sound"}
              aria-label={soundOn ? "Mute notification sound" : "Turn on notification sound"}
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5 text-[#0B5F73]" /> : <VolumeX className="h-3.5 w-3.5" />}
            </Button>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-auto px-2 py-1 text-xs font-normal text-primary"
                onClick={() => void markAllAsRead()}
              >
                <CheckCheck className="mr-1 h-3.5 w-3.5" strokeWidth={1.5} />
                Mark all read
              </Button>
            )}
          </div>
        </DropdownMenuLabel>
        {permission === "default" && (
          <div className="border-t border-border bg-[#F4F8F9] px-3 py-2">
            <button
              type="button"
              onClick={() => void handleEnablePhoneAlerts()}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#B7CCD3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0B5F73] hover:border-[#0B5F73]"
            >
              <BellRing className="h-3.5 w-3.5" />
              Enable phone &amp; desktop alerts
            </button>
          </div>
        )}
        <DropdownMenuSeparator />
        <ScrollArea className="h-[280px]">
          {notifications.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              No notifications yet
            </div>
          ) : (
            notifications.map((notification) => (
              <DropdownMenuItem
                key={notification.id}
                className={`flex cursor-pointer flex-col items-start p-3 ${
                  !notification.read ? "bg-muted/40" : ""
                }`}
                onClick={() => !notification.read && void markAsRead(notification.id)}
              >
                <div className="flex w-full items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-white">
                    {getTypeIcon(notification.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-foreground">{notification.title}</p>
                      {!notification.read && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      )}
                    </div>
                    <p className="line-clamp-2 text-xs text-muted-foreground mt-0.5">
                      {notification.message}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              </DropdownMenuItem>
            ))
          )}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default NotificationBell;
