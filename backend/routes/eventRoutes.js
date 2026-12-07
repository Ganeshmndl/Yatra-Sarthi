import { Router } from "express";
import {
  createEvent,
  deleteEvent,
  getEventById,
  getEvents,
  updateEvent,
} from "../controllers/eventController.js";
import {
  getMyPrivatePass,
  registerForPrivateEvent,
} from "../controllers/privateRegistrationController.js";
import { protect } from "../middleware/authMiddleware.js";
import {
  validateEventId,
  validateEventPayload,
} from "../middleware/eventValidationMiddleware.js";
import {
  authorizeRoles,
  requireAdmin,
} from "../middleware/roleMiddleware.js";

const router = Router();

router.use(protect);
router.get("/", authorizeRoles("user", "committee", "admin"), getEvents);
router.post(
  "/:eventId/private-register",
  authorizeRoles("user"),
  registerForPrivateEvent,
);
router.get(
  "/:eventId/my-pass",
  authorizeRoles("user"),
  getMyPrivatePass,
);
router.get(
  "/:id",
  authorizeRoles("user", "committee", "admin"),
  validateEventId,
  getEventById,
);
router.post("/", requireAdmin, validateEventPayload, createEvent);
router.put(
  "/:id",
  requireAdmin,
  validateEventId,
  validateEventPayload,
  updateEvent,
);
router.delete("/:id", requireAdmin, validateEventId, deleteEvent);

export default router;
