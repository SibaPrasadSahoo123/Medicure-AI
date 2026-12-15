import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/context/AuthContext";
import { apiErrorMessage } from "@/services/api";
import { ROLE_LABELS } from "@/data/demo";

const schema = z.object({
  name:  z.string().min(2, "Name is required"),
  email: z.string().email("Enter a valid email"),
  phone: z.string().min(7, "Enter a valid phone"),
});

type FormData = z.infer<typeof schema>;

export default function Profile() {
  const { user, updateProfile } = useAuth();
  if (!user) return null;

  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const defaults: FormData = {
    name:  user.name,
    email: user.email,
    phone: user.phone ?? "",
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  const onSubmit = async (form: FormData) => {
    try {
      await updateProfile({ name: form.name, phone: form.phone });
      // After a successful save reset dirty-state so Cancel no longer appears active
      reset({ ...form });
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to update profile"));
    }
  };

  const handleCancel = () => {
    // Revert form back to the values that were last saved / loaded
    reset(defaults);
    toast("Changes discarded.");
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Profile Settings" description="Manage your personal information." />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Avatar card */}
        <Card className="p-6 text-center">
          <Avatar className="mx-auto h-20 w-20">
            <AvatarFallback className="text-xl">{initials}</AvatarFallback>
          </Avatar>
          <h2 className="mt-3 text-base font-semibold">{user.name}</h2>
          <p className="text-sm text-muted-foreground">{user.email}</p>
          <p className="mt-2 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
            {ROLE_LABELS[user.role]}
          </p>
          {user.hospitalName && (
            <p className="mt-3 text-xs text-muted-foreground">{user.hospitalName}</p>
          )}
        </Card>

        {/* Form card */}
        <Card className="p-6 lg:col-span-2">
          <h2 className="text-base font-semibold">Personal Information</h2>
          <Separator className="my-4" />
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Full name</Label>
              <Input id="name" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              {/* Email is managed by Firebase Auth — display-only */}
              <Input id="email" type="email" readOnly className="cursor-not-allowed opacity-60" {...register("email")} />
              <p className="text-xs text-muted-foreground">
                Email is managed by Firebase Authentication and cannot be changed here.
              </p>
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" {...register("phone")} placeholder="+91 98765 43210" />
              {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={!isDirty || isSubmitting}
                onClick={handleCancel}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!isDirty || isSubmitting}>
                {isSubmitting ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
