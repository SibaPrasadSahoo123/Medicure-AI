import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  MessageSquare,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";
import { format, addDays, startOfToday } from "date-fns";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { doctorsService, hospitalsService, appointmentsService, consentsService } from "@/services/resources";
import { paymentsService, startRazorpayCheckout } from "@/services/payments";
import { apiErrorMessage } from "@/services/api";
import { cn } from "@/lib/utils";
import type { Doctor, DoctorSchedule, Hospital } from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Generate HH:mm slot strings between start and end with given duration. */
function generateSlots(startTime: string, endTime: string, durationMin: number): string[] {
  const toMins = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const toHHmm = (mins: number) => {
    const h = Math.floor(mins / 60).toString().padStart(2, "0");
    const m = (mins % 60).toString().padStart(2, "0");
    return `${h}:${m}`;
  };
  const slots: string[] = [];
  let cur = toMins(startTime);
  const end = toMins(endTime);
  while (cur + durationMin <= end) {
    slots.push(toHHmm(cur));
    cur += durationMin;
  }
  return slots;
}

/** Next N days that match a schedule's dayOfWeek. */
function nextAvailableDays(schedules: DoctorSchedule[], count = 14) {
  const activeDays = new Set(
    schedules.filter((s) => s.isAvailable).map((s) => s.dayOfWeek)
  );
  const days: Date[] = [];
  const start = addDays(startOfToday(), 1); // earliest is tomorrow
  for (let i = 0; days.length < count && i < 90; i++) {
    const d = addDays(start, i);
    if (activeDays.has(d.getDay())) days.push(d);
  }
  return days;
}

// ── Step indicators ───────────────────────────────────────────────────────────

const STEPS = [
  { icon: Building2, label: "Hospital" },
  { icon: Stethoscope, label: "Doctor" },
  { icon: Calendar, label: "Date & Slot" },
  { icon: MessageSquare, label: "Concern" },
  { icon: CheckCircle2, label: "Confirm" },
];

function StepBar({ current }: { current: number }) {
  return (
    <div className="mb-8 flex items-center justify-between">
      {STEPS.map((s, i) => {
        const Icon = s.icon;
        const done = i < current;
        const active = i === current;
        return (
          <div key={i} className="flex flex-1 items-center">
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all",
                  done
                    ? "border-secondary bg-secondary text-white"
                    : active
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-muted text-muted-foreground"
                )}
              >
                {done ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </div>
              <span
                className={cn(
                  "hidden text-[11px] font-medium sm:block",
                  active ? "text-primary" : done ? "text-secondary" : "text-muted-foreground"
                )}
              >
                {s.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={cn(
                  "mx-1 h-0.5 flex-1 transition-colors",
                  done ? "bg-secondary" : "bg-border"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function BookAppointment() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);

  // Data
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [hospitalSearch, setHospitalSearch] = useState("");
  const [doctorSearch, setDoctorSearch] = useState("");
  const [fetchingHospitals, setFetchingHospitals] = useState(true);
  const [fetchingDoctors, setFetchingDoctors] = useState(false);
  const [fetchingSchedules, setFetchingSchedules] = useState(false);

  // Selections
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [concernText, setConcernText] = useState("");

  // Load approved hospitals on mount
  useEffect(() => {
    setFetchingHospitals(true);
    hospitalsService
      .list({ status: "approved", limit: 100 })
      .then((r) => setHospitals(r.items))
      .catch(() => toast.error("Could not load hospitals"))
      .finally(() => setFetchingHospitals(false));
  }, []);

  // Load doctors when hospital selected
  useEffect(() => {
    if (!selectedHospital) return;
    setFetchingDoctors(true);
    setDoctors([]);
    setSelectedDoctor(null);
    setSchedules([]);
    doctorsService
      .list({ hospitalId: selectedHospital._id, limit: 100 })
      .then((r) => setDoctors(r.items))
      .catch(() => toast.error("Could not load doctors"))
      .finally(() => setFetchingDoctors(false));
  }, [selectedHospital]);

  // Load schedules when doctor selected
  useEffect(() => {
    if (!selectedDoctor) return;
    setFetchingSchedules(true);
    setSchedules([]);
    setSelectedDate(null);
    setSelectedSlot(null);
    doctorsService
      .getSchedules(selectedDoctor._id)
      .then((r) => setSchedules(r.items))
      .catch(() => toast.error("Could not load schedules"))
      .finally(() => setFetchingSchedules(false));
  }, [selectedDoctor]);

  const availableDays = useMemo(
    () => nextAvailableDays(schedules, 14),
    [schedules]
  );

  const slotsForDate = useMemo(() => {
    if (!selectedDate || !schedules.length) return [];
    const dow = selectedDate.getDay();
    const sch = schedules.find((s) => s.dayOfWeek === dow && s.isAvailable);
    if (!sch) return [];
    return generateSlots(sch.startTime, sch.endTime, sch.slotDurationMin);
  }, [selectedDate, schedules]);

  const filteredHospitals = hospitals.filter((h) =>
    h.name.toLowerCase().includes(hospitalSearch.toLowerCase()) ||
    (h.address?.city ?? "").toLowerCase().includes(hospitalSearch.toLowerCase())
  );

  const filteredDoctors = doctors.filter((d) => {
    const name = typeof d.userId === "object" ? (d.userId as { name: string }).name : "";
    return (
      name.toLowerCase().includes(doctorSearch.toLowerCase()) ||
      (d.specialization ?? "").toLowerCase().includes(doctorSearch.toLowerCase())
    );
  });

  const canProceed = [
    !!selectedHospital,
    !!selectedDoctor,
    !!selectedDate && !!selectedSlot,
    true, // concern is optional
    true,
  ][step];

  const submit = async () => {
    if (!selectedHospital || !selectedDoctor || !selectedDate || !selectedSlot) return;
    setLoading(true);
    try {
      const slotDurationMin =
        schedules.find((s) => s.dayOfWeek === selectedDate.getDay())?.slotDurationMin ?? 30;
      const [h, m] = selectedSlot.split(":").map(Number);
      const endH = Math.floor((h * 60 + m + slotDurationMin) / 60);
      const endM = (h * 60 + m + slotDurationMin) % 60;
      const endTime = `${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`;

      const appointmentDraft = {
        doctorId: typeof selectedDoctor.userId === "object"
          ? (selectedDoctor.userId as { _id: string })._id
          : selectedDoctor.userId,
        hospitalId: selectedHospital._id,
        departmentId: selectedDoctor.departmentId,
        slot: {
          date: format(selectedDate, "yyyy-MM-dd"),
          startTime: selectedSlot,
          endTime,
        },
        reason: reason || "General consultation",
        concernText: concernText || undefined,
      };

      // Grant consent exactly as before — payment does not change consent flow.
      await consentsService.grant({
        grantedToType: "hospital",
        hospitalId: selectedHospital._id,
        role: "doctor",
        purpose: `Appointment on ${format(selectedDate, "d MMM yyyy")} — ${reason || "General consultation"}`,
        scope: ["appointments", "records"],
        expiresAt: addDays(selectedDate, 30).toISOString(),
      });

      const fee = Number(selectedDoctor.consultationFee || 0);

      if (fee > 0) {
        // ── Paid consultation: Razorpay order → checkout → server verify ──
        const cfg = await paymentsService.config();
        if (!cfg.configured || !cfg.keyId) {
          toast.error(
            "Online payment is not configured on this server yet. Please book at the hospital desk or contact support."
          );
          return;
        }

        const order = await paymentsService.createOrder({
          serviceType: "appointment",
          appointment: appointmentDraft,
        });

        if (order.alreadyPaid) {
          toast.success("This consultation fee was already paid — your appointment is confirmed.");
          navigate("/app/patient/bills");
          return;
        }
        if (order.free) {
          // Server says no charge — fall through to direct booking.
        } else if (order.orderId && order.keyId) {
          await startRazorpayCheckout({
            keyId: order.keyId,
            orderId: order.orderId,
            amountPaise: order.amount ?? 0,
            currency: order.currency,
            description: `Consultation — ${
              typeof selectedDoctor.userId === "object"
                ? (selectedDoctor.userId as { name: string }).name
                : "Medicure doctor"
            }`,
            onSuccess: async (rz) => {
              try {
                const verified = await paymentsService.verify({
                  razorpay_order_id: rz.razorpay_order_id,
                  razorpay_payment_id: rz.razorpay_payment_id,
                  razorpay_signature: rz.razorpay_signature,
                });
                if (verified.verified) {
                  toast.success(
                    `Payment successful — appointment confirmed. Receipt ${verified.payment.receiptNumber ?? ""}.`
                  );
                  navigate("/app/patient/bills");
                } else {
                  toast.error("Payment could not be verified — the appointment was NOT booked. Please retry.");
                }
              } catch (e) {
                toast.error(apiErrorMessage(e, "Verification failed — the appointment was NOT booked. Please retry."));
              }
            },
            onDismiss: () => toast.info("Payment cancelled — your slot is released. You can retry booking."),
          });
          return; // success path completes inside the checkout handler
        } else {
          toast.error("Could not start payment. Please try again.");
          return;
        }
      }

      // ── Free consultation (or server confirmed zero fee): book directly ──
      await appointmentsService.create(appointmentDraft);
      toast.success("Appointment booked! Check your dashboard for status updates.");
      navigate("/app/patient");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Booking failed — please try again."));
    } finally {
      setLoading(false);
    }
  };

  // ── Render steps ─────────────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Book Appointment"
        description="Choose a hospital, doctor, and time slot."
        actions={
          step > 0 ? (
            <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
          ) : undefined
        }
      />

      <StepBar current={step} />

      {/* ── Step 0 : Hospital ─────────────────────────────────────────────── */}
      {step === 0 && (
        <Card className="p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold">Select a Hospital</h2>
            <p className="text-sm text-muted-foreground">Choose the hospital where you want to book your appointment.</p>
          </div>
          <Input
            placeholder="Search by name or city…"
            value={hospitalSearch}
            onChange={(e) => setHospitalSearch(e.target.value)}
          />
          {fetchingHospitals ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
            </div>
          ) : filteredHospitals.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">No approved hospitals found.</p>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {filteredHospitals.map((h) => (
                <button
                  key={h._id}
                  onClick={() => setSelectedHospital(h)}
                  className={cn(
                    "w-full rounded-xl border p-4 text-left transition-all hover:border-primary/50 hover:shadow-sm",
                    selectedHospital?._id === h._id
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{h.name}</p>
                      {h.address?.city && (
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          📍 {h.address.city}{h.address.state ? `, ${h.address.state}` : ""}
                        </p>
                      )}
                      {h.contact?.phone && (
                        <p className="text-xs text-muted-foreground">📞 {h.contact.phone}</p>
                      )}
                    </div>
                    <Badge variant="success" className="shrink-0">Approved</Badge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* ── Step 1 : Doctor ───────────────────────────────────────────────── */}
      {step === 1 && (
        <Card className="p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold">Select a Doctor</h2>
            <p className="text-sm text-muted-foreground">
              Doctors at <span className="font-medium">{selectedHospital?.name}</span>.
            </p>
          </div>
          <Input
            placeholder="Search by name or specialization…"
            value={doctorSearch}
            onChange={(e) => setDoctorSearch(e.target.value)}
          />
          {fetchingDoctors ? (
            <div className="space-y-3">
              {[1, 2].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
            </div>
          ) : filteredDoctors.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">No doctors found in this hospital.</p>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {filteredDoctors.map((d) => {
                const name = typeof d.userId === "object"
                  ? (d.userId as { name: string }).name
                  : "Doctor";
                return (
                  <button
                    key={d._id}
                    onClick={() => setSelectedDoctor(d)}
                    className={cn(
                      "w-full rounded-xl border p-4 text-left transition-all hover:border-primary/50 hover:shadow-sm",
                      selectedDoctor?._id === d._id
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-border"
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-lg">
                        {name.charAt(0)}
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold">{name}</p>
                        {d.specialization && (
                          <p className="text-sm text-secondary">{d.specialization}</p>
                        )}
                        {d.qualifications && (
                          <p className="text-xs text-muted-foreground">{d.qualifications}</p>
                        )}
                      </div>
                      {d.consultationFee && (
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold">₹{d.consultationFee}</p>
                          <p className="text-xs text-muted-foreground">per visit</p>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* ── Step 2 : Date & Slot ──────────────────────────────────────────── */}
      {step === 2 && (
        <Card className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold">Choose a Date & Time Slot</h2>
            <p className="text-sm text-muted-foreground">
              Available schedule for{" "}
              <span className="font-medium">
                {typeof selectedDoctor?.userId === "object"
                  ? (selectedDoctor.userId as { name: string }).name
                  : "Doctor"}
              </span>.
            </p>
          </div>

          {fetchingSchedules ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          ) : availableDays.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
              <Clock className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm font-medium">No schedule set for this doctor yet.</p>
              <p className="mt-1 text-xs text-muted-foreground">Please contact the hospital to confirm availability.</p>
            </div>
          ) : (
            <>
              {/* Available day schedule info */}
              <div className="flex flex-wrap gap-2">
                {schedules.filter(s => s.isAvailable).map((s) => (
                  <div key={s._id} className="rounded-lg border border-secondary/30 bg-secondary/5 px-3 py-1.5 text-xs">
                    <span className="font-semibold">{DAY_FULL[s.dayOfWeek]}</span>
                    <span className="text-muted-foreground"> · {s.startTime}–{s.endTime}</span>
                  </div>
                ))}
              </div>

              {/* Date grid */}
              <div>
                <Label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Select date
                </Label>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {availableDays.map((d) => (
                    <button
                      key={d.toISOString()}
                      onClick={() => { setSelectedDate(d); setSelectedSlot(null); }}
                      className={cn(
                        "flex flex-col items-center rounded-xl border p-2.5 transition-all hover:border-primary/50",
                        selectedDate?.toDateString() === d.toDateString()
                          ? "border-primary bg-primary text-white shadow-sm"
                          : "border-border bg-card hover:bg-muted"
                      )}
                    >
                      <span className={cn(
                        "text-[10px] font-semibold uppercase",
                        selectedDate?.toDateString() === d.toDateString() ? "text-white/70" : "text-muted-foreground"
                      )}>
                        {DAY_NAMES[d.getDay()]}
                      </span>
                      <span className="mt-0.5 text-sm font-bold">{format(d, "d")}</span>
                      <span className={cn(
                        "text-[10px]",
                        selectedDate?.toDateString() === d.toDateString() ? "text-white/70" : "text-muted-foreground"
                      )}>
                        {format(d, "MMM")}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Time slots */}
              {selectedDate && (
                <div>
                  <Label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Select time — {format(selectedDate, "EEEE, d MMMM")}
                  </Label>
                  {slotsForDate.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No slots available for this day.</p>
                  ) : (
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                      {slotsForDate.map((slot) => (
                        <button
                          key={slot}
                          onClick={() => setSelectedSlot(slot)}
                          className={cn(
                            "rounded-lg border px-3 py-2 text-sm font-medium transition-all hover:border-primary/50",
                            selectedSlot === slot
                              ? "border-primary bg-primary text-white"
                              : "border-border bg-card hover:bg-muted"
                          )}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {/* ── Step 3 : Concern ──────────────────────────────────────────────── */}
      {step === 3 && (
        <Card className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold">Describe Your Concern</h2>
            <p className="text-sm text-muted-foreground">
              Optional — helps the doctor prepare before your visit.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reason">Brief reason for visit</Label>
            <Input
              id="reason"
              placeholder="e.g. Chest pain, Follow-up, Routine check-up…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="concern">Additional details (optional)</Label>
            <textarea
              id="concern"
              className="w-full rounded-lg border border-input bg-background p-3.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              rows={5}
              placeholder="Describe your symptoms, duration, relevant history, or any questions for the doctor…"
              value={concernText}
              onChange={(e) => setConcernText(e.target.value)}
              maxLength={2000}
            />
            <p className="text-xs text-muted-foreground">
              You can also upload medical documents from the AI Summary page after booking.
            </p>
          </div>
        </Card>
      )}

      {/* ── Step 4 : Confirm ──────────────────────────────────────────────── */}
      {step === 4 && selectedHospital && selectedDoctor && selectedDate && selectedSlot && (
        <Card className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold">Confirm Your Appointment</h2>
            <p className="text-sm text-muted-foreground">
              Review the details before confirming. This will also grant the hospital access to your records for this appointment.
            </p>
          </div>

          <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
            {[
              {
                icon: Building2,
                label: "Hospital",
                value: selectedHospital.name,
                sub: selectedHospital.address?.city,
              },
              {
                icon: Stethoscope,
                label: "Doctor",
                value: typeof selectedDoctor.userId === "object"
                  ? (selectedDoctor.userId as { name: string }).name
                  : "Doctor",
                sub: selectedDoctor.specialization,
              },
              {
                icon: Calendar,
                label: "Date",
                value: format(selectedDate, "EEEE, d MMMM yyyy"),
              },
              {
                icon: Clock,
                label: "Time",
                value: selectedSlot,
                sub: selectedDoctor.consultationFee
                  ? `Consultation fee ₹${selectedDoctor.consultationFee}`
                  : undefined,
              },
              ...(reason
                ? [{ icon: MessageSquare, label: "Reason", value: reason }]
                : []),
            ].map(({ icon: Icon, label, value, sub }) => (
              <div key={label} className="flex items-center gap-4 bg-muted/20 px-5 py-4">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="font-semibold">{value}</p>
                  {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-secondary/30 bg-secondary/5 p-4 text-sm text-secondary">
            <p className="font-semibold">Consent note</p>
            <p className="mt-0.5 text-secondary/80">
              Booking will grant <strong>{selectedHospital.name}</strong> access to your appointments
              and medical records for this visit (valid 30 days). You can revoke this any time from the Consents page.
            </p>
          </div>
        </Card>
      )}

      {/* ── Navigation buttons ────────────────────────────────────────────── */}
      <div className="flex justify-end gap-3">
        {step < STEPS.length - 1 ? (
          <Button
            onClick={() => setStep((s) => s + 1)}
            disabled={!canProceed}
            className="min-w-[140px]"
          >
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            onClick={submit}
            disabled={loading || !canProceed}
            className="min-w-[180px]"
          >
            {loading ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Processing…
              </>
            ) : Number(selectedDoctor?.consultationFee || 0) > 0 ? (
              <>
                <CheckCircle2 className="h-4 w-4" /> Proceed to Payment (₹{selectedDoctor?.consultationFee})
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" /> Confirm Booking
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
