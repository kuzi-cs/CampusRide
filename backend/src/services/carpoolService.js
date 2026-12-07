import mongoose from "mongoose";

import User from "../models/User.js";
import RideOffer from "../models/RideOffer.js";
import RideRequest from "../models/RideRequest.js";
import Booking from "../models/Booking.js";

import {
    getTravelAvailability
} from "./scheduleService.js";

import {
    findOwnedVehicle
} from "./vehicleService.js";

import {
    isValidDay
} from "../utils/timeUtils.js";

import {
    createError
} from "../utils/httpUtils.js";

const checkActiveBooking = async (
    userId,
    day,
    direction
) => {
    const booking = await Booking.exists({
        userId,
        day,
        direction,
        isActive: true
    });

    if (booking) {
        throw createError(
            "You already have an active carpool ride",
            409
        );
    }
};

// Validate request fields
const validateBody = (data, allowedFields) => {
    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {
        throw createError("Invalid request body", 400);
    }

    for (const field of Object.keys(data)) {
        if (!allowedFields.includes(field)) {
            throw createError(
                `Unknown field: ${field}`,
                400
            );
        }
    }
};

// Retrieve active user
const findUser = async (userId) => {
    const user = await User.findById(userId);

    if (!user || !user.isActive) {
        throw createError("User not found", 404);
    }

    return user;
};

// Validate day and direction
const validateTrip = (data) => {
    if (!isValidDay(data.day)) {
        throw createError("Invalid day", 400);
    }

    if (
        !["morning", "evening"].includes(
            data.direction
        )
    ) {
        throw createError("Invalid direction", 400);
    }

    if (
        typeof data.pickupLocation !== "string" ||
        !data.pickupLocation.trim() ||
        data.pickupLocation.trim().length > 100
    ) {
        throw createError(
            "Invalid pickup location",
            400
        );
    }
};

// Retrieve automatic travel window
const getTravelWindow = async (
    userId,
    day,
    direction
) => {
    const result =
        await getTravelAvailability(userId);

    const dailyAvailability =
        result.availability.find(
            item => item.day === day
        );

    if (
        !dailyAvailability ||
        !dailyAvailability.hasClass
    ) {
        throw createError(
            "No class scheduled on this day",
            400
        );
    }

    const window = dailyAvailability[direction];

    if (!window) {
        throw createError(
            "Travel direction is unavailable or disabled",
            400
        );
    }

    if (direction === "morning") {
        return {
            earliestTime: window.earliestArrival,
            latestTime: window.latestArrival
        };
    }

    return {
        earliestTime: window.earliestDeparture,
        latestTime: window.latestDeparture
    };
};

// Create driver ride offer
export const createRideOffer = async (
    userId,
    data
) => {
    validateBody(data, [
        "vehicleId",
        "day",
        "direction",
        "pickupLocation",
        "availableSeats"
    ]);

    validateTrip(data);
    await checkActiveBooking(
        userId,
        data.day,
        data.direction
    );

    const user = await findUser(userId);

    // Verify transportation role
    if (!["driver", "both"].includes(user.role)) {
        throw createError(
            "Only drivers can create ride offers",
            403
        );
    }

    // Verify vehicle ownership
    const vehicle = await findOwnedVehicle(
        userId,
        data.vehicleId
    );

    // Verify seat capacity
    if (
        !Number.isInteger(data.availableSeats) ||
        data.availableSeats < 1 ||
        data.availableSeats > vehicle.passengerCapacity
    ) {
        throw createError(
            "Available seats exceed vehicle capacity or are invalid",
            400
        );
    }

    // Prevent duplicate driver offers
    const existingOffer = await RideOffer.exists({
        driverId: userId,
        day: data.day,
        direction: data.direction,
        status: {
            $in: ["open", "matched"]
        }
    });

    if (existingOffer) {
        throw createError(
            "An open ride offer already exists",
            409
        );
    }

    // Prevent being driver and passenger simultaneously
    const existingRequest = await RideRequest.exists({
        passengerId: userId,
        day: data.day,
        direction: data.direction,
        status: {
            $in: ["open", "matched"]
        }
    });

    if (existingRequest) {
        throw createError(
            "Cancel your passenger request before offering a ride",
            409
        );
    }

    // Automatically calculate schedule-based time
    const window = await getTravelWindow(
        userId,
        data.day,
        data.direction
    );

    return await RideOffer.create({
        driverId: userId,
        vehicleId: vehicle._id,
        day: data.day,
        direction: data.direction,
        residentialArea: user.residentialArea,
        pickupLocation: data.pickupLocation.trim(),
        earliestTime: window.earliestTime,
        latestTime: window.latestTime,
        availableSeats: data.availableSeats
    });
};

// Retrieve driver's offers
export const getRideOffers = async (userId) => {
    return await RideOffer.find({
        driverId: userId
    })
        .populate(
            "vehicleId",
            "brand model color plateNumber passengerCapacity"
        )
        .sort({ createdAt: -1 });
};

// Create passenger ride request
export const createRideRequest = async (
    userId,
    data
) => {
    validateBody(data, [
        "day",
        "direction",
        "pickupLocation"
    ]);

    validateTrip(data);
    await checkActiveBooking(
        userId,
        data.day,
        data.direction
    );

    const user = await findUser(userId);

    // Verify transportation role
    if (!["passenger", "both"].includes(user.role)) {
        throw createError(
            "Only passengers can create ride requests",
            403
        );
    }

    // Prevent duplicate passenger requests
    const existingRequest = await RideRequest.exists({
        passengerId: userId,
        day: data.day,
        direction: data.direction,
        status: {
            $in: ["open", "matched"]
        }
    });

    if (existingRequest) {
        throw createError(
            "An open ride request already exists",
            409
        );
    }

    // Prevent conflicting driver offer
    const existingOffer = await RideOffer.exists({
        driverId: userId,
        day: data.day,
        direction: data.direction,
        status: {
            $in: ["open", "matched"]
        }
    });

    if (existingOffer) {
        throw createError(
            "Cancel your driver offer before requesting a ride",
            409
        );
    }

    // Automatically calculate travel window
    const window = await getTravelWindow(
        userId,
        data.day,
        data.direction
    );

    return await RideRequest.create({
        passengerId: userId,
        day: data.day,
        direction: data.direction,
        residentialArea: user.residentialArea,
        pickupLocation: data.pickupLocation.trim(),
        earliestTime: window.earliestTime,
        latestTime: window.latestTime
    });
};

// Retrieve passenger requests
export const getRideRequests = async (userId) => {
    return await RideRequest.find({
        passengerId: userId
    }).sort({ createdAt: -1 });
};

// Cancel an owned open ride record
const cancelRideRecord = async (
    Model,
    ownerField,
    userId,
    recordId
) => {
    if (!mongoose.isValidObjectId(recordId)) {
        throw createError("Invalid record ID", 400);
    }

    const record = await Model.findOneAndUpdate(
        {
            _id: recordId,
            [ownerField]: userId,
            status: "open"
        },
        {
            $set: { status: "cancelled" }
        },
        {
            new: true
        }
    );

    if (!record) {
        const existing = await Model.exists({
            _id: recordId,
            [ownerField]: userId
        });

        if (!existing) {
            throw createError("Record not found", 404);
        }

        throw createError(
            "Only open records can be cancelled",
            409
        );
    }

    return record;
};

// Cancel driver offer
export const cancelRideOffer = async (
    userId,
    offerId
) => {
    return await cancelRideRecord(
        RideOffer,
        "driverId",
        userId,
        offerId
    );
};

// Cancel passenger request
export const cancelRideRequest = async (
    userId,
    requestId
) => {
    return await cancelRideRecord(
        RideRequest,
        "passengerId",
        userId,
        requestId
    );
};