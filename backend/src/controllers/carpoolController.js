import * as carpoolService
    from "../services/carpoolService.js";

import { handleError } from "../utils/httpUtils.js";

// POST /api/ride-offers
export const createRideOffer = async (req, res) => {
    try {
        const offer =
            await carpoolService.createRideOffer(
                req.user._id,
                req.body
            );

        res.status(201).json({
            message: "Ride offer created successfully",
            offer
        });

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/ride-offers
export const getRideOffers = async (req, res) => {
    try {
        const offers =
            await carpoolService.getRideOffers(
                req.user._id
            );

        res.status(200).json(offers);

    } catch (error) {
        handleError(res, error);
    }
};

// PATCH /api/ride-offers/:id/cancel
export const cancelRideOffer = async (req, res) => {
    try {
        const offer =
            await carpoolService.cancelRideOffer(
                req.user._id,
                req.params.id
            );

        res.status(200).json({
            message: "Ride offer cancelled successfully",
            offer
        });

    } catch (error) {
        handleError(res, error);
    }
};

// POST /api/ride-requests
export const createRideRequest = async (req, res) => {
    try {
        const request =
            await carpoolService.createRideRequest(
                req.user._id,
                req.body
            );

        res.status(201).json({
            message: "Ride request created successfully",
            request
        });

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/ride-requests
export const getRideRequests = async (req, res) => {
    try {
        const requests =
            await carpoolService.getRideRequests(
                req.user._id
            );

        res.status(200).json(requests);

    } catch (error) {
        handleError(res, error);
    }
};

// PATCH /api/ride-requests/:id/cancel
export const cancelRideRequest = async (req, res) => {
    try {
        const request =
            await carpoolService.cancelRideRequest(
                req.user._id,
                req.params.id
            );

        res.status(200).json({
            message: "Ride request cancelled successfully",
            request
        });

    } catch (error) {
        handleError(res, error);
    }
};