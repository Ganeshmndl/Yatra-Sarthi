import { Router } from "express";
import {
  checkInGuest,
  getEventGuests,
  getEventStats,
  listAssignedEvents,
  scanGuestPass,
} from "../controllers/checkInController.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireAssignedPrivateEvent } from "../middleware/checkInStaffMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

const router = Router();

router.use(protect, authorizeRoles("checkin_staff"));
router.get("/events", listAssignedEvents);
router.get(
  "/events/:eventId/stats",
  requireAssignedPrivateEvent,
  getEventStats,
);
router.get(
  "/events/:eventId/guests",
  requireAssignedPrivateEvent,
  getEventGuests,
);
router.post(
  "/events/:eventId/scan",
  requireAssignedPrivateEvent,
  scanGuestPass,
);
router.post(
  "/events/:eventId/registrations/:registrationId/check-in",
  requireAssignedPrivateEvent,
  checkInGuest,
);

export default router;
