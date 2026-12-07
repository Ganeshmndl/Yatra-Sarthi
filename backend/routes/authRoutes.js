import { Router } from "express";
import {
  getCurrentUser,
  loginUser,
  registerUser,
  selectEvent,
  updateProfile,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { imageUpload } from "../middleware/uploadMiddleware.js";
import {
  validateLogin,
  validateRegister,
} from "../middleware/validationMiddleware.js";

const router = Router();

router.post("/register", validateRegister, registerUser);
router.post("/login", validateLogin, loginUser);
router.get("/me", protect, getCurrentUser);
router.patch(
  "/profile",
  protect,
  imageUpload.single("profileImage"),
  updateProfile,
);
router.put(
  "/select-event",
  protect,
  authorizeRoles("user", "committee", "admin"),
  selectEvent,
);

export default router;
