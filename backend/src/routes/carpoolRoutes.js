import express from "express";

import authenticate
    from "../middleware/authMiddleware.js";

import {
    createRideOffer,
    getRideOffers,
    cancelRideOffer,
    createRideRequest,
    getRideRequests,
    cancelRideRequest
} from "../controllers/carpoolController.js";

const router = express.Router();

router.use(authenticate);

// Driver ride offers
router.post("/ride-offers", createRideOffer);
router.get("/ride-offers", getRideOffers);

router.patch(
    "/ride-offers/:id/cancel",
    cancelRideOffer
);

// Passenger ride requests
router.post("/ride-requests", createRideRequest);
router.get("/ride-requests", getRideRequests);

router.patch(
    "/ride-requests/:id/cancel",
    cancelRideRequest
);

export default router;