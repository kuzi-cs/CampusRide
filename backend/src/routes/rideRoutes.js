import express from "express";

import authenticate
    from "../middleware/authMiddleware.js";

import {
    generateRide,
    getRides,
    getRideById,
    acceptRide,
    rejectRide,
    cancelRide,
    completeRide,
    getBookings
} from "../controllers/rideController.js";

const router = express.Router();

router.post(
    "/rides/generate",
    authenticate,
    generateRide
);

router.get(
    "/rides",
    authenticate,
    getRides
);

router.get(
    "/rides/:id",
    authenticate,
    getRideById
);

router.post(
    "/rides/:id/accept",
    authenticate,
    acceptRide
);

router.post(
    "/rides/:id/reject",
    authenticate,
    rejectRide
);

router.post(
    "/rides/:id/cancel",
    authenticate,
    cancelRide
);

router.post(
    "/rides/:id/complete",
    authenticate,
    completeRide
);

router.get(
    "/bookings",
    authenticate,
    getBookings
);

export default router;