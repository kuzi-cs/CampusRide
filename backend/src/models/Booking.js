import mongoose from "mongoose";

import { DAYS } from "../utils/timeUtils.js";

const bookingSchema = new mongoose.Schema(
    {
        rideId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "CarpoolRide",
            required: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        role: {
            type: String,
            enum: ["driver", "passenger"],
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

        status: {
            type: String,
            enum: [
                "pending",
                "accepted",
                "rejected",
                "cancelled",
                "completed"
            ],
            default: "pending"
        },

        isActive: {
            type: Boolean,
            default: true
        },

        respondedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// One booking per participant per ride
bookingSchema.index(
    {
        rideId: 1,
        userId: 1
    },
    {
        unique: true
    }
);

// Prevent simultaneous active assignments
bookingSchema.index(
    {
        userId: 1,
        day: 1,
        direction: 1
    },
    {
        unique: true,
        partialFilterExpression: {
            isActive: true
        }
    }
);

const Booking = mongoose.model(
    "Booking",
    bookingSchema
);

export default Booking;