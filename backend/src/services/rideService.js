import mongoose from "mongoose";

import User from "../models/User.js";
import Vehicle from "../models/Vehicle.js";
import RideOffer from "../models/RideOffer.js";
import RideRequest from "../models/RideRequest.js";
import CarpoolRide from "../models/CarpoolRide.js";
import Booking from "../models/Booking.js";

import {
    prepareData
} from "./aiMatchingService.js";

import {
    geneticAlgorithm
} from "../ai/geneticAlgorithm.js";

import {
    greedyAlgorithm
} from "../ai/greedyAlgorithm.js";

import {
    createError
} from "../utils/httpUtils.js";

import {
    isValidDay
} from "../utils/timeUtils.js";

import {
    getTravelAvailability
} from "./scheduleService.js";

// Execute database transaction
const runTransaction = async (operation) => {
    const session = await mongoose.startSession();

    try {
        return await session.withTransaction(
            async () => {
                return await operation(session);
            }
        );

    } finally {
        await session.endSession();
    }
};

// Find ride belonging to current participant
const findOwnedRide = async (
    userId,
    rideId,
    session = null
) => {
    if (!mongoose.isValidObjectId(rideId)) {
        throw createError("Invalid ride ID", 400);
    }

    const query = CarpoolRide.findOne({
        _id: rideId,
        $or: [
            { driverId: userId },
            { passengerIds: userId }
        ]
    });

    if (session) {
        query.session(session);
    }

    const ride = await query;

    if (!ride) {
        throw createError("Ride not found", 404);
    }

    return ride;
};

// Verify participant schedule is still compatible
const validateParticipant = async (
    userId,
    day,
    direction,
    selectedTime,
    expectedRole,
    residentialArea
) => {
    const user = await User.findById(userId);

    if (!user || !user.isActive) {
        throw createError(
            "A participant is unavailable",
            409
        );
    }

    if (
        user.role !== expectedRole &&
        user.role !== "both"
    ) {
        throw createError(
            "Participant transportation role changed",
            409
        );
    }

    if (
        user.residentialArea.trim().toLowerCase() !==
        residentialArea.trim().toLowerCase()
    ) {
        throw createError(
            "Participant residential area changed",
            409
        );
    }

    const result =
        await getTravelAvailability(userId);

    const availability = result.availability.find(
        item => item.day === day
    );

    const window = availability?.[direction];

    if (!window) {
        throw createError(
            "Participant travel availability changed",
            409
        );
    }

    const earliest =
        direction === "morning"
            ? window.earliestArrival
            : window.earliestDeparture;

    const latest =
        direction === "morning"
            ? window.latestArrival
            : window.latestDeparture;

    if (
        selectedTime < earliest ||
        selectedTime > latest
    ) {
        throw createError(
            "Participant schedule is no longer compatible",
            409
        );
    }
};

// Generate and save personal ride proposal
export const generateRide = async (
    userId,
    data
) => {
    const {
        day,
        direction,
        algorithm = "genetic"
    } = data || {};

    if (!isValidDay(day)) {
        throw createError("Invalid day", 400);
    }

    if (
        !["morning", "evening"].includes(direction)
    ) {
        throw createError("Invalid direction", 400);
    }

    if (
        !["greedy", "genetic"].includes(algorithm)
    ) {
        throw createError("Invalid algorithm", 400);
    }

    const existingBooking = await Booking.exists({
        userId,
        day,
        direction,
        isActive: true
    });

    if (existingBooking) {
        throw createError(
            "You already have an active ride",
            409
        );
    }

    // Retrieve current eligible participants
    const { drivers, passengers } =
        await prepareData(day, direction);

    const currentUserId = String(userId);

    const participating =
        drivers.some(
            driver => driver.userId === currentUserId
        ) ||
        passengers.some(
            passenger =>
                passenger.userId === currentUserId
        );

    if (!participating) {
        throw createError(
            "You do not have an eligible open offer or request",
            403
        );
    }

    // Run AI algorithm
    const result = algorithm === "greedy"
        ? greedyAlgorithm(drivers, passengers)
        : geneticAlgorithm(drivers, passengers);

    // Save only the group involving the current user
    const group = result.arrangements.find(
        arrangement =>
            arrangement.driverId === currentUserId ||
            arrangement.passengerIds.includes(
                currentUserId
            )
    );

    if (!group) {
        throw createError(
            "No compatible carpool arrangement found",
            409
        );
    }

    // Revalidate participants before reserving records
    await validateParticipant(
        group.driverId,
        day,
        direction,
        group.selectedTime,
        "driver",
        group.residentialArea
    );

    for (const passengerId of group.passengerIds) {
        await validateParticipant(
            passengerId,
            day,
            direction,
            group.selectedTime,
            "passenger",
            group.residentialArea
        );
    }

    return await runTransaction(async (session) => {

        // Verify offer is still available
        const offer = await RideOffer.findOne({
            _id: group.offerId,
            driverId: group.driverId,
            day,
            direction,
            status: "open"
        }).session(session);

        if (!offer) {
            throw createError(
                "Ride offer is no longer available",
                409
            );
        }

        // Verify vehicle availability
        const vehicle = await Vehicle.findOne({
            _id: offer.vehicleId,
            ownerId: offer.driverId,
            isActive: true
        }).session(session);

        if (
            !vehicle ||
            group.passengerIds.length >
                vehicle.passengerCapacity ||
            group.passengerIds.length >
                offer.availableSeats
        ) {
            throw createError(
                "Vehicle capacity or availability changed",
                409
            );
        }

        // Verify passenger requests
        const requests = await RideRequest.find({
            _id: { $in: group.requestIds },
            day,
            direction,
            status: "open"
        }).session(session);

        if (
            requests.length !== group.requestIds.length
        ) {
            throw createError(
                "A passenger request is no longer available",
                409
            );
        }

        // Verify no participant has another active ride
        const participantIds = [
            group.driverId,
            ...group.passengerIds
        ];

        const conflictingBooking =
            await Booking.exists({
                userId: { $in: participantIds },
                day,
                direction,
                isActive: true
            }).session(session);

        if (conflictingBooking) {
            throw createError(
                "A participant already has another ride",
                409
            );
        }

        // Create ride
        const [ride] = await CarpoolRide.create(
            [{
                offerId: offer._id,
                driverId: group.driverId,
                vehicleId: vehicle._id,
                passengerIds: group.passengerIds,
                requestIds: group.requestIds,
                day,
                direction,
                residentialArea: group.residentialArea,
                earliestTime: group.earliestTime,
                latestTime: group.latestTime,
                selectedTime: group.selectedTime,
                algorithm: result.algorithm,
                status: "proposed"
            }],
            { session }
        );

        // Prepare participant bookings
        const bookings = [
            {
                rideId: ride._id,
                userId: group.driverId,
                role: "driver",
                day,
                direction
            },

            ...group.passengerIds.map(
                passengerId => ({
                    rideId: ride._id,
                    userId: passengerId,
                    role: "passenger",
                    day,
                    direction
                })
            )
        ];

        await Booking.insertMany(
            bookings,
            { session }
        );

        // Reserve driver offer
        const offerUpdate =
            await RideOffer.updateOne(
                {
                    _id: offer._id,
                    status: "open"
                },
                {
                    $set: { status: "matched" }
                },
                { session }
            );

        if (offerUpdate.modifiedCount !== 1) {
            throw createError(
                "Unable to reserve ride offer",
                409
            );
        }

        // Reserve passenger requests
        const requestUpdate =
            await RideRequest.updateMany(
                {
                    _id: { $in: group.requestIds },
                    status: "open"
                },
                {
                    $set: { status: "matched" }
                },
                { session }
            );

        if (
            requestUpdate.modifiedCount !==
            group.requestIds.length
        ) {
            throw createError(
                "Unable to reserve all passenger requests",
                409
            );
        }

        return {
            ride,
            participantCount: bookings.length
        };
    });
};

// Retrieve personal rides
export const getRides = async (userId) => {
    return await CarpoolRide.find({
        $or: [
            { driverId: userId },
            { passengerIds: userId }
        ]
    }).sort({
        createdAt: -1
    });
};

// Retrieve one ride and participant responses
export const getRideById = async (
    userId,
    rideId
) => {
    const ride = await findOwnedRide(
        userId,
        rideId
    );

    const bookings = await Booking.find({
        rideId: ride._id
    })
        .populate("userId", "name")
        .select(
            "userId role status respondedAt"
        );

    return {
        ride,
        bookings
    };
};

// Retrieve personal bookings
export const getBookings = async (userId) => {
    return await Booking.find({
        userId
    })
        .populate(
            "rideId",
            "day direction selectedTime status"
        )
        .sort({
            createdAt: -1
        });
};

// Accept proposed ride
export const acceptRide = async (
    userId,
    rideId
) => {
    // Revalidate proposed arrangement
    const proposal = await findOwnedRide(
        userId,
        rideId
    );

    if (proposal.status !== "proposed") {
        throw createError(
            "Ride is not awaiting acceptance",
            409
        );
    }

    await validateParticipant(
        proposal.driverId,
        proposal.day,
        proposal.direction,
        proposal.selectedTime,
        "driver",
        proposal.residentialArea
    );

    for (const passengerId of proposal.passengerIds) {
        await validateParticipant(
            passengerId,
            proposal.day,
            proposal.direction,
            proposal.selectedTime,
            "passenger",
            proposal.residentialArea
        );
    }

    return await runTransaction(async (session) => {

        const ride = await findOwnedRide(
            userId,
            rideId,
            session
        );

        if (ride.status !== "proposed") {
            throw createError(
                "Ride is not awaiting acceptance",
                409
            );
        }

        // Update current participant response
        const booking =
            await Booking.findOneAndUpdate(
                {
                    rideId: ride._id,
                    userId,
                    status: "pending"
                },
                {
                    $set: {
                        status: "accepted",
                        respondedAt: new Date()
                    }
                },
                {
                    new: true,
                    session
                }
            );

        if (!booking) {
            throw createError(
                "You have already responded",
                409
            );
        }

        const remaining = await Booking.countDocuments({
            rideId: ride._id,
            status: { $ne: "accepted" }
        }).session(session);

        // Confirm ride when everyone accepts
        if (remaining === 0) {
            ride.status = "confirmed";
            ride.confirmedAt = new Date();
        }

        // Force a shared ride write so simultaneous
        // responses cannot silently miss confirmation
        ride.increment();

        await ride.save({ session });

        return {
            message: remaining === 0
                ? "Carpool ride confirmed"
                : "Ride accepted successfully",

            rideStatus: ride.status,
            remainingParticipants: remaining
        };
    });
};

// Cancel proposal or confirmed ride
const terminateRide = async (
    userId,
    rideId,
    rejection
) => {
    return await runTransaction(async (session) => {

        const ride = await findOwnedRide(
            userId,
            rideId,
            session
        );

        const validStatuses = rejection
            ? ["proposed"]
            : ["proposed", "confirmed"];

        if (!validStatuses.includes(ride.status)) {
            throw createError(
                "Ride cannot be cancelled or rejected",
                409
            );
        }

        ride.status = "cancelled";
        ride.isActive = false;
        ride.cancelledAt = new Date();

        await ride.save({ session });

        // Release driver offer
        await RideOffer.updateOne(
            {
                _id: ride.offerId,
                status: "matched"
            },
            {
                $set: { status: "open" }
            },
            { session }
        );

        // Release passenger requests
        await RideRequest.updateMany(
            {
                _id: { $in: ride.requestIds },
                status: "matched"
            },
            {
                $set: { status: "open" }
            },
            { session }
        );

        // Cancel all participant bookings
        await Booking.updateMany(
            {
                rideId: ride._id
            },
            {
                $set: {
                    status: "cancelled",
                    isActive: false
                }
            },
            { session }
        );

        // Record participant who rejected
        if (rejection) {
            await Booking.updateOne(
                {
                    rideId: ride._id,
                    userId
                },
                {
                    $set: {
                        status: "rejected",
                        respondedAt: new Date()
                    }
                },
                { session }
            );
        }

        return {
            message: rejection
                ? "Ride proposal rejected"
                : "Ride cancelled successfully",

            rideStatus: "cancelled"
        };
    });
};

// Reject proposed ride
export const rejectRide = async (
    userId,
    rideId
) => {
    return await terminateRide(
        userId,
        rideId,
        true
    );
};

// Cancel ride
export const cancelRide = async (
    userId,
    rideId
) => {
    return await terminateRide(
        userId,
        rideId,
        false
    );
};

// Complete confirmed ride
export const completeRide = async (
    userId,
    rideId
) => {
    return await runTransaction(async (session) => {

        const ride = await findOwnedRide(
            userId,
            rideId,
            session
        );

        // Only driver can complete ride
        if (
            String(ride.driverId) !== String(userId)
        ) {
            throw createError(
                "Only the driver can complete this ride",
                403
            );
        }

        if (ride.status !== "confirmed") {
            throw createError(
                "Only confirmed rides can be completed",
                409
            );
        }

        ride.status = "completed";
        ride.isActive = false;
        ride.completedAt = new Date();

        await ride.save({ session });

        await Booking.updateMany(
            {
                rideId: ride._id
            },
            {
                $set: {
                    status: "completed",
                    isActive: false
                }
            },
            { session }
        );

        await RideOffer.updateOne(
            { _id: ride.offerId },
            { $set: { status: "completed" } },
            { session }
        );

        await RideRequest.updateMany(
            { _id: { $in: ride.requestIds } },
            { $set: { status: "completed" } },
            { session }
        );

        return {
            message: "Ride completed successfully",
            rideStatus: "completed"
        };
    });
};