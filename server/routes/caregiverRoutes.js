import { Router }       from "express";
import { protect }      from "../middleware/auth.js";
import { requireRole }  from "../middleware/rbac.js";
import { validateBody } from "../middleware/validate.js";
import { upload }       from "../middleware/upload.js";
import {
  requireCaregiverField,
  requireCaregiverAccess,
} from "../middleware/caregiverConsent.js";
import {
  caregiverSchema,
  inviteCaregiverSchema,
  extendConsentSchema,
  medicationScheduleSchema,
  scheduleSlotSchema,
  careNoteSchema,
  reminderSchema,
  reminderUpdateSchema,
  photoResolveSchema,
} from "../validators/schemas.js";
import {
  listCaregivers,
  getCaregiver,
  createCaregiver,
  revokeCaregiver,
  inviteCaregiver,
  extendConsent,
} from "../controllers/caregiverController.js";
import {
  getPatientView,
  listSchedules,
  createSchedule,
  updateScheduleSlot,
  listCareNotes,
  createCareNote,
  uploadCarePhoto,
  listPhotoReviews,
  resolveMismatch,
  listMismatchesForReview,
  listReminders,
  createReminder,
  updateReminder,
  listPermissions,
} from "../controllers/caregiverPatientController.js";

const router  = Router();
const cgOnly  = [protect, requireRole("caregiver")];
const clinical = [protect, requireRole("doctor", "pharmacist", "hospital_admin", "super_admin")];

// MUST come before /:id wildcard
router.post("/invite", protect, requireRole("patient"), validateBody(inviteCaregiverSchema), inviteCaregiver);

router.get ("/", protect, listCaregivers);
router.post("/", protect, validateBody(caregiverSchema), createCaregiver);

// 8.2
router.get("/portal/patient-view", ...cgOnly, requireCaregiverAccess, getPatientView);

// 8.3 Schedule
router.get  ("/portal/schedule",           ...cgOnly, requireCaregiverField("schedules"), listSchedules);
router.post ("/portal/schedule",           ...cgOnly, requireCaregiverField("schedules"), validateBody(medicationScheduleSchema), createSchedule);
router.patch("/portal/schedule/:id/slot",  ...cgOnly, requireCaregiverField("schedules"), validateBody(scheduleSlotSchema), updateScheduleSlot);

// 8.3 Care notes
router.get ("/portal/care-notes", ...cgOnly, requireCaregiverField("status_notes"), listCareNotes);
router.post("/portal/care-notes", ...cgOnly, requireCaregiverField("status_notes"), validateBody(careNoteSchema), createCareNote);

// 8.4 Photos
router.post("/portal/photo-upload", ...cgOnly, requireCaregiverField("photos"), upload.single("photo"), uploadCarePhoto);
router.get ("/portal/photos",       ...cgOnly, requireCaregiverField("photos"), listPhotoReviews);

// 8.4 Mismatch review (clinical staff only)
router.get  ("/portal/mismatches",             ...clinical, listMismatchesForReview);
router.patch("/portal/mismatches/:id/resolve", ...clinical, validateBody(photoResolveSchema), resolveMismatch);

// 8.5 Reminders
router.get  ("/portal/reminders",    ...cgOnly, requireCaregiverAccess, listReminders);
router.post ("/portal/reminders",    ...cgOnly, requireCaregiverAccess, validateBody(reminderSchema), createReminder);
router.patch("/portal/reminders/:id",...cgOnly, validateBody(reminderUpdateSchema), updateReminder);

// 8.5 Permissions
router.get("/portal/permissions", ...cgOnly, listPermissions);

// 8.5 Extend consent (patient only)
router.patch("/:id/extend", protect, requireRole("patient"), validateBody(extendConsentSchema), extendConsent);

// MUST be last
router.patch("/:id/revoke", protect, revokeCaregiver);
router.get  ("/:id",        protect, getCaregiver);

export default router;
