import express from "express";

import authenticate
    from "../middleware/authMiddleware.js";

import {
    addSchedule,
    getSchedules,
    getScheduleById,
    getSchedulesByDay,
    updateSchedule,
    deleteSchedule,
    getWeeklySchedule,
    getTravelAvailability
} from "../controllers/scheduleController.js";

const router = express.Router();

// Protect all schedule routes
router.use(authenticate);

// General schedule routes
router.post("/", addSchedule);
router.get("/", getSchedules);

// Specific routes
router.get("/weekly", getWeeklySchedule);

router.get(
    "/availability",
    getTravelAvailability
);

router.get(
    "/day/:day",
    getSchedulesByDay
);

// Individual schedule management
router.get("/:id", getScheduleById);
router.put("/:id", updateSchedule);
router.delete("/:id", deleteSchedule);

export default router;