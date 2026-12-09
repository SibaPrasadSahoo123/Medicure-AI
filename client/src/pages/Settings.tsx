import { toast } from "sonner";
import { BellRing, Globe, Moon, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function ToggleRow({
  icon: Icon,
  title,
  desc,
  defaultOn,
}: {
  icon: typeof BellRing;
  title: string;
  desc: string;
  defaultOn?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-4">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-2 text-primary">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{desc}</p>
        </div>
      </div>
      <button
        onClick={() => toast.success("Preference updated. (Demo)")}
        className={`relative h-6 w-11 rounded-full transition-colors ${defaultOn ? "bg-secondary" : "bg-muted"}`}
        aria-label={title}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${defaultOn ? "left-[1.375rem]" : "left-0.5"}`}
        />
      </button>
    </div>
  );
}

export default function Settings() {
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Platform preferences and security options." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-base font-semibold">Notifications</h2>
          <Separator className="my-2" />
          <ToggleRow icon={BellRing} title="Email notifications" desc="Receive appointment and result updates by email." defaultOn />
          <ToggleRow icon={BellRing} title="Push notifications" desc="Real-time alerts in your browser." defaultOn />
          <ToggleRow icon={ShieldCheck} title="Access alerts" desc="Notify me when my records are accessed." defaultOn />
        </Card>

        <Card className="p-6">
          <h2 className="text-base font-semibold">Appearance & Language</h2>
          <Separator className="my-4" />
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Moon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium">Theme</p>
                  <p className="text-xs text-muted-foreground">Light mode is the default.</p>
                </div>
              </div>
              <Select defaultValue="light">
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Globe className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium">AI language</p>
                  <p className="text-xs text-muted-foreground">For voice & OCR.</p>
                </div>
              </div>
              <Select defaultValue="en">
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="hi">Hindi</SelectItem>
                  <SelectItem value="or">Odia</SelectItem>
                  <SelectItem value="te">Telugu</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => toast.success("Settings saved. (Demo)")}>Save preferences</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
