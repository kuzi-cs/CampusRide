import * as rideService
    from "../services/rideService.js";

import {
    handleError
} from "../utils/httpUtils.js";

// POST /api/rides/generate
export const generateRide = async (req, res) => {
    try {
        const result =
            await rideService.generateRide(
                req.user._id,
                req.body
            );

        res.status(201).json({
            message: "Ride proposal generated successfully",
            ...result
        });

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/rides
export const getRides = async (req, res) => {
    try {
        const rides =
            await rideService.getRides(
                req.user._id
            );

        res.status(200).json(rides);

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/rides/:id
export const getRideById = async (req, res) => {
    try {
        const result =
            await rideService.getRideById(
                req.user._id,
                req.params.id
            );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
};

// POST /api/rides/:id/accept
export const acceptRide = async (req, res) => {
    try {
        const result =
            await rideService.acceptRide(
                req.user._id,
                req.params.id
            );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
};

// POST /api/rides/:id/reject
export const rejectRide = async (req, res) => {
    try {
        const result =
            await rideService.rejectRide(
                req.user._id,
                req.params.id
            );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
};

// POST /api/rides/:id/cancel
export const cancelRide = async (req, res) => {
    try {
        const result =
            await rideService.cancelRide(
                req.user._id,
                req.params.id
            );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
};

// POST /api/rides/:id/complete
export const completeRide = async (req, res) => {
    try {
        const result =
            await rideService.completeRide(
                req.user._id,
                req.params.id
            );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/bookings
export const getBookings = async (req, res) => {
    try {
        const bookings =
            await rideService.getBookings(
                req.user._id
            );

        res.status(200).json(bookings);

    } catch (error) {
        handleError(res, error);
    }
};