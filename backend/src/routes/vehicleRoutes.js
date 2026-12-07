import express from "express";

import authenticate
    from "../middleware/authMiddleware.js";

import {
    registerVehicle,
    getVehicles,
    updateVehicle,
    deleteVehicle
} from "../controllers/vehicleController.js";

const router = express.Router();

router.use(authenticate);

router.post("/", registerVehicle);
router.get("/", getVehicles);
router.put("/:id", updateVehicle);
router.delete("/:id", deleteVehicle);

export default router;