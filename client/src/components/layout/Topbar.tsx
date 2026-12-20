import { useNavigate } from "react-router-dom";
import { LogOut, Menu, PanelLeft, PanelLeftClose, Settings, User as UserIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/context/AuthContext";
import { ROLE_LABELS_LABEL } from "@/lib/roleLabels";
import { NotificationPanel } from "./NotificationPanel";
import { Sidebar } from "./Sidebar";

interface TopbarProps {
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

/**
 * Glass-effect application topbar: mobile sidebar sheet, desktop collapse
 * toggle, welcome identity, live notifications and the profile dropdown.
 * Navigation targets and logout behaviour are unchanged.
 */
export function Topbar({ sidebarCollapsed = false, onToggleSidebar }: TopbarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border/70 bg-card/80 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-card/60 lg:px-6">
      {/* Left: mobile sheet + desktop collapse toggle + identity */}
      <div className="flex items-center gap-2">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="lg:hidden">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 bg-primary p-0">
            <Sidebar collapsed={false} />
          </SheetContent>
        </Sheet>

        {onToggleSidebar && (
          <Button
            variant="ghost"
            size="icon"
            className="hidden lg:inline-flex"
            onClick={onToggleSidebar}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? <PanelLeft className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </Button>
        )}

        <div className="hidden sm:block">
          <p className="text-sm font-semibold tracking-tight text-foreground">
            Welcome back, {user.name.split(" ").slice(0, 1).join(" ")}
          </p>
          <p className="text-xs text-muted-foreground">{user.hospitalName ?? "Platform"}</p>
        </div>
      </div>

      {/* Right: notifications + avatar menu */}
      <div className="flex items-center gap-1.5">
        <NotificationPanel />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-full p-1 transition-all hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring active:scale-95">
              <Avatar className="h-9 w-9 ring-2 ring-background">
                {user.avatar && <AvatarImage src={user.avatar} alt={user.name} className="object-cover" />}
                <AvatarFallback className="bg-primary/10 text-primary">{initials}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <p className="text-sm font-semibold">{user.name}</p>
              <p className="text-xs font-normal text-muted-foreground">{user.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/app/profile")}>
              <UserIcon className="h-4 w-4" /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/app/settings")}>
              <Settings className="h-4 w-4" /> Settings
            </DropdownMenuItem>
            <DropdownMenuItem disabled className="text-muted-foreground">
              Role: {ROLE_LABELS_LABEL(user.role)}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => {
                logout();
                navigate("/login");
              }}
            >
              <LogOut className="h-4 w-4" /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
