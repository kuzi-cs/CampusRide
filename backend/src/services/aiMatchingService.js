import User from "../models/User.js";
import Vehicle from "../models/Vehicle.js";
import RideOffer from "../models/RideOffer.js";
import RideRequest from "../models/RideRequest.js";
import Booking from "../models/Booking.js";

import {
    getTravelAvailability
} from "./scheduleService.js";

import {
    greedyAlgorithm
} from "../ai/greedyAlgorithm.js";

import {
    geneticAlgorithm,
    DEFAULT_CONFIG
} from "../ai/geneticAlgorithm.js";

import {
    createError
} from "../utils/httpUtils.js";

import {
    isValidDay
} from "../utils/timeUtils.js";

import {
    getIlmuMatchingInsights
} from "./ilmuService.js";

const MAX_RECORDS = 200;

// Retrieve and prepare matching data
export const prepareData = async (day, direction) => {
    const query = {
        day,
        direction,
        status: "open"
    };

    const [offers, requests] = await Promise.all([
        RideOffer.find(query)
            .sort({ _id: 1 })
            .limit(MAX_RECORDS + 1)
            .lean(),

        RideRequest.find(query)
            .sort({ _id: 1 })
            .limit(MAX_RECORDS + 1)
            .lean()
    ]);

    const activeBookings = await Booking.find({
    day,
    direction,
    isActive: true
    }).select("userId").lean();

    const bookedUsers = new Set(
        activeBookings.map(
            booking => String(booking.userId)
        )
    );

    if (
        offers.length > MAX_RECORDS ||
        requests.length > MAX_RECORDS
    ) {
        throw createError(
            "Matching dataset exceeds prototype limit",
            400
        );
    }

    const userIds = [
        ...new Set([
            ...offers.map(
                offer => String(offer.driverId)
            ),
            ...requests.map(
                request => String(request.passengerId)
            )
        ])
    ];

    const users = await User.find({
        _id: { $in: userIds },
        isActive: true
    }).lean();

    const userMap = new Map(
        users.map(user => [
            String(user._id),
            user
        ])
    );

    const vehicles = await Vehicle.find({
        _id: {
            $in: offers.map(
                offer => offer.vehicleId
            )
        },
        isActive: true
    }).lean();

    const vehicleMap = new Map(
        vehicles.map(vehicle => [
            String(vehicle._id),
            vehicle
        ])
    );

    // Recalculate current schedule availability
    const availabilityMap = new Map();

    const getCurrentWindow = async (userId) => {
        if (!availabilityMap.has(userId)) {
            const result =
                await getTravelAvailability(userId);

            const availability =
                result.availability.find(
                    item => item.day === day
                );

            availabilityMap.set(
                userId,
                availability?.[direction] || null
            );
        }

        const window = availabilityMap.get(userId);

        if (!window) {
            return null;
        }

        return direction === "morning"
            ? {
                earliestTime: window.earliestArrival,
                latestTime: window.latestArrival
            }
            : {
                earliestTime: window.earliestDeparture,
                latestTime: window.latestDeparture
            };
    };

    const drivers = [];
    const passengers = [];

    // Prepare driver records
    for (const offer of offers) {
        const userId = String(offer.driverId);
        if (bookedUsers.has(userId)) {
            continue;
        }

        const user = userMap.get(userId);

        const vehicle = vehicleMap.get(
            String(offer.vehicleId)
        );

        if (
            !user ||
            !vehicle ||
            !["driver", "both"].includes(user.role)
        ) {
            continue;
        }

        if (String(vehicle.ownerId) !== userId) {
            continue;
        }

        if (
            !Number.isInteger(offer.availableSeats) ||
            offer.availableSeats < 1 ||
            offer.availableSeats >
                vehicle.passengerCapacity
        ) {
            continue;
        }

        // Require recreation after area changes
        if (
            offer.residentialArea.trim().toLowerCase() !==
            user.residentialArea.trim().toLowerCase()
        ) {
            continue;
        }

        const window = await getCurrentWindow(
            userId
        );

        if (!window) {
            continue;
        }

        drivers.push({
            id: String(offer._id),
            userId,
            vehicleId: String(vehicle._id),
            day,
            direction,
            residentialArea: user.residentialArea,
            availableSeats: offer.availableSeats,
            ...window
        });
    }

    const driverIds = new Set(
        drivers.map(driver => driver.userId)
    );

    const passengerIds = new Set();

    // Prepare passenger records
    for (const request of requests) {
        const userId = String(request.passengerId);
        if (bookedUsers.has(userId)) {
            continue;
        }

        const user = userMap.get(userId);

        if (
            !user ||
            !["passenger", "both"].includes(user.role)
        ) {
            continue;
        }

        // Prevent simultaneous driver/passenger roles
        if (
            driverIds.has(userId) ||
            passengerIds.has(userId)
        ) {
            continue;
        }

        if (
            request.residentialArea.trim().toLowerCase() !==
            user.residentialArea.trim().toLowerCase()
        ) {
            continue;
        }

        const window = await getCurrentWindow(
            userId
        );

        if (!window) {
            continue;
        }

        passengers.push({
            id: String(request._id),
            userId,
            day,
            direction,
            residentialArea: user.residentialArea,
            ...window
        });

        passengerIds.add(userId);
    }

    return {
        drivers,
        passengers,
        excludedOffers: offers.length - drivers.length,
        excludedRequests:
            requests.length - passengers.length
    };
};

// Return only recommendations involving current user
const formatResult = (result, userId) => {
    const id = String(userId);

    const myMatches = result.arrangements
        .filter(group =>
            group.driverId === id ||
            group.passengerIds.includes(id)
        )
        .map(group => ({
            role: group.driverId === id
                ? "driver"
                : "passenger",

            day: group.day,
            direction: group.direction,
            residentialArea: group.residentialArea,
            earliestTime: group.earliestTime,
            latestTime: group.latestTime,
            selectedTime: group.selectedTime,
            matchedPassengers: group.matchedPassengers,
            availableSeats: group.availableSeats
        }));

    return {
        algorithm: result.algorithm,
        config: result.config,
        myMatches,
        metrics: result.metrics,
        executionTimeMs: result.executionTimeMs,
        history: result.history
    };
};

// Generate matching recommendations
export const generateMatches = async (
    userId,
    data
) => {
    const {
        day,
        direction,
        algorithm = "genetic",
        config = {}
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
        !["greedy", "genetic", "compare"]
            .includes(algorithm)
    ) {
        throw createError("Invalid algorithm", 400);
    }

    if (
        !config ||
        typeof config !== "object" ||
        Array.isArray(config)
    ) {
        throw createError(
            "Invalid algorithm configuration",
            400
        );
    }

    for (const key of Object.keys(config)) {
        if (!Object.hasOwn(DEFAULT_CONFIG, key)) {
            throw createError(
                `Unknown configuration: ${key}`,
                400
            );
        }
    }

    const {
        drivers,
        passengers,
        excludedOffers,
        excludedRequests
    } = await prepareData(day, direction);

    const id = String(userId);

    const participating =
        drivers.some(d => d.userId === id) ||
        passengers.some(p => p.userId === id);

    if (!participating) {
        throw createError(
            "You do not have an eligible open offer or request",
            403
        );
    }

    if (
        drivers.length === 0 ||
        passengers.length === 0
    ) {
        throw createError(
            "No available drivers or passengers",
            409
        );
    }

    const metadata = {
        day,
        direction,
        excludedOffers,
        excludedRequests,
        persisted: false
    };

    if (algorithm === "greedy") {
        const greedy = greedyAlgorithm(drivers, passengers);
        const result = formatResult(greedy, userId);
        const aiInsights = await getIlmuMatchingInsights({
            result: greedy,
            day,
            direction
        });

        return {
            ...metadata,
            result: {
                ...result,
                aiInsights
            }
        };
    }

    let genetic;

    try {
        genetic = geneticAlgorithm(
            drivers,
            passengers,
            config
        );

    } catch (error) {
        throw createError(error.message, 400);
    }

    if (algorithm === "genetic") {
        const result = formatResult(genetic, userId);
        const aiInsights = await getIlmuMatchingInsights({
            result: genetic,
            day,
            direction
        });

        return {
            ...metadata,
            result: {
                ...result,
                aiInsights
            }
        };
    }

    const greedy = greedyAlgorithm(
        drivers,
        passengers
    );
    const geneticResult = formatResult(genetic, userId);
    const aiInsights = await getIlmuMatchingInsights({
        result: genetic,
        day,
        direction
    });

    return {
        ...metadata,
        greedy: formatResult(greedy, userId),
        genetic: {
            ...geneticResult,
            aiInsights
        },

        improvement: {
            additionalMatches:
                genetic.metrics.matchedCount -
                greedy.metrics.matchedCount,

            matchingRateChange: Number(
                (
                    genetic.metrics.matchingRate -
                    greedy.metrics.matchingRate
                ).toFixed(2)
            ),

            waitingTimeReduction:
                greedy.metrics.totalWaitingTime -
                genetic.metrics.totalWaitingTime,

            vehiclesReduced:
                greedy.metrics.vehiclesUsed -
                genetic.metrics.vehiclesUsed
        }
    };
};