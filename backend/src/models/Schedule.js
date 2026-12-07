import mongoose from "mongoose";

import {
    DAYS,
    isValidTime
} from "../utils/timeUtils.js";

const scheduleSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        day: {
            type: String,
            enum: DAYS,
            required: true
        },

        subject: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },

        startTime: {
            type: String,
            required: true,
            validate: {
                validator: isValidTime,
                message: "Invalid start time"
            }
        },

        endTime: {
            type: String,
            required: true,
            validate: [
                {
                    validator: isValidTime,
                    message: "Invalid end time"
                },
                {
                    validator: function (value) {
                        return value > this.startTime;
                    },
                    message: "End time must be after start time"
                }
            ]
        },

        location: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        }
    },
    {
        timestamps: true
    }
);

// Improve timetable query performance
scheduleSchema.index({
    userId: 1,
    day: 1,
    startTime: 1
});

const Schedule = mongoose.model(
    "Schedule",
    scheduleSchema
);

export default Schedule;