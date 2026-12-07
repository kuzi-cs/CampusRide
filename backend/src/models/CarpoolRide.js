import mongoose from "mongoose";

import {
    DAYS,
    isValidTime
} from "../utils/timeUtils.js";

const carpoolRideSchema = new mongoose.Schema(
    {
        offerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "RideOffer",
            required: true
        },

        driverId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        vehicleId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Vehicle",
            required: true
        },

        passengerIds: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        }],

        requestIds: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "RideRequest"
        }],

        day: {
            type: String,
            enum: DAYS,
            required: true
        },

        direction: {
            type: String,
            enum: ["morning", "evening"],
            required: true
        },

        residentialArea: {
            type: String,
            required: true
        },

        earliestTime: {
            type: String,
            required: true,
            validate: isValidTime
        },

        latestTime: {
            type: String,
            required: true,
            validate: isValidTime
        },

        selectedTime: {
            type: String,
            required: true,
            validate: isValidTime
        },

        algorithm: {
            type: String,
            enum: [
                "greedy-baseline",
                "genetic-algorithm", 'driver-selection'
            ],
            required: true
        },

        status: {
            type: String,
            enum: [
                "proposed",
                "confirmed",
                "cancelled",
                "completed"
            ],
            default: "proposed"
        },

        isActive: {
            type: Boolean,
            default: true
        },

        confirmedAt: {
            type: Date,
            default: null
        },

        cancelledAt: {
            type: Date,
            default: null
        },

        completedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Prevent multiple active rides for the same offer
carpoolRideSchema.index(
    { offerId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            isActive: true
        }
    }
);

// Improve personal ride queries
carpoolRideSchema.index({ driverId: 1 });
carpoolRideSchema.index({ passengerIds: 1 });

const CarpoolRide = mongoose.model(
    "CarpoolRide",
    carpoolRideSchema
);

export default CarpoolRide;