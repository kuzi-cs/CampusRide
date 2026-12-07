import express from "express";

import authenticate from "../middleware/authMiddleware.js";

import {
    getProfile,
    updateProfile,
    changePassword,
    getPreferences,
    updatePreferences
} from "../controllers/userController.js";

const router = express.Router();

// Protect all user routes
router.use(authenticate);

// Profile management
router.get("/me", getProfile);
router.put("/me", updateProfile);

// Password management
router.put("/me/password", changePassword);

// Preferences management
router.get("/me/preferences", getPreferences);
router.put("/me/preferences", updatePreferences);

export default router;