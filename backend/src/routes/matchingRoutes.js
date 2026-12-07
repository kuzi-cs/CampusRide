import express from "express";

import authenticate
    from "../middleware/authMiddleware.js";

import {
    runMatching
} from "../controllers/matchingController.js";

const router = express.Router();

router.use(authenticate);

router.post("/match", runMatching);

export default router;