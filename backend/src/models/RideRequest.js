import mongoose from "mongoose";

import {
    DAYS,
    isValidTime
} from "../utils/timeUtils.js";

const rideRequestSchema = new mongoose.Schema(
    {
        passengerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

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
            required: true,
            trim: true
        },

        pickupLocation: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },

        earliestTime: {
            type: String,
            required: true,
            validate: isValidTime
        },

        latestTime: {
            type: String,
            required: true,
            validate: [
                {
                    validator: isValidTime,
                    message: "Invalid latest time"
                },
                {
                    validator: function (value) {
                        return value >= this.earliestTime;
                    },
                    message: "Invalid travel time window"
                }
            ]
        },

        status: {
            type: String,
            enum: [
                "open",
                "matched",
                "cancelled",
                "completed"
            ],
            default: "open"
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate open requests
rideRequestSchema.index(
    {
        passengerId: 1,
        day: 1,
        direction: 1
    },
    {
        unique: true,
        partialFilterExpression: {
            status: "open"
        }
    }
);

const RideRequest = mongoose.model(
    "RideRequest",
    rideRequestSchema
);

export default RideRequest;