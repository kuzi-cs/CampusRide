import mongoose from "mongoose";
import Schedule from "../models/Schedule.js";
import User from "../models/User.js";

import {
    DAYS,
    isValidDay,
    isValidTime,
    timeToMinutes,
    minutesToTime
} from "../utils/timeUtils.js";

// Create HTTP error
const createError = (message, status) => {
    const error = new Error(message);
    error.status = status;

    return error;
};

const allowedFields = [
    "day",
    "subject",
    "startTime",
    "endTime",
    "location"
];

// Validate request body
const validateBody = (data) => {
    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) ||
        Object.keys(data).length === 0
    ) {
        throw createError(
            "Schedule data is required",
            400
        );
    }

    for (const field of Object.keys(data)) {
        if (!allowedFields.includes(field)) {
            throw createError(
                `Cannot update field: ${field}`,
                400
            );
        }
    }
};

// Validate schedule data
const validateSchedule = (data) => {
    const {
        day,
        subject,
        startTime,
        endTime,
        location
    } = data;

    if (!isValidDay(day)) {
        throw createError("Invalid day", 400);
    }

    if (
        typeof subject !== "string" ||
        !subject.trim() ||
        subject.trim().length > 100
    ) {
        throw createError("Invalid subject", 400);
    }

    if (
        !isValidTime(startTime) ||
        !isValidTime(endTime)
    ) {
        throw createError(
            "Time must use HH:MM format",
            400
        );
    }

    if (
        timeToMinutes(endTime) <=
        timeToMinutes(startTime)
    ) {
        throw createError(
            "End time must be after start time",
            400
        );
    }

    if (
        typeof location !== "string" ||
        !location.trim() ||
        location.trim().length > 100
    ) {
        throw createError("Invalid location", 400);
    }
};

// Check for overlapping classes
const checkOverlap = async (
    userId,
    day,
    startTime,
    endTime,
    excludeId = null
) => {
    const query = {
        userId,
        day,
        startTime: { $lt: endTime },
        endTime: { $gt: startTime }
    };

    // Exclude current schedule during updates
    if (excludeId) {
        query._id = { $ne: excludeId };
    }

    const existing = await Schedule.findOne(query);

    if (existing) {
        throw createError(
            `Schedule overlaps with ${existing.subject}`,
            409
        );
    }
};

// Find a schedule owned by the current student
const findOwnedSchedule = async (
    userId,
    scheduleId
) => {
    if (!mongoose.isValidObjectId(scheduleId)) {
        throw createError(
            "Invalid schedule ID",
            400
        );
    }

    const schedule = await Schedule.findOne({
        _id: scheduleId,
        userId
    });

    if (!schedule) {
        throw createError(
            "Schedule not found",
            404
        );
    }

    return schedule;
};

// Add new class schedule
export const addSchedule = async (userId, data) => {
    validateBody(data);
    validateSchedule(data);

    const {
        day,
        subject,
        startTime,
        endTime,
        location
    } = data;

    await checkOverlap(
        userId,
        day,
        startTime,
        endTime
    );

    const schedule = await Schedule.create({
        userId,
        day,
        subject: subject.trim(),
        startTime,
        endTime,
        location: location.trim()
    });

    return schedule;
};

// Retrieve all class schedules
export const getSchedules = async (userId) => {
    const schedules = await Schedule.find({
        userId
    });

    return schedules.sort((a, b) => {
        const dayDifference =
            DAYS.indexOf(a.day) -
            DAYS.indexOf(b.day);

        return (
            dayDifference ||
            a.startTime.localeCompare(b.startTime)
        );
    });
};

// Retrieve one schedule
export const getScheduleById = async (
    userId,
    scheduleId
) => {
    return await findOwnedSchedule(
        userId,
        scheduleId
    );
};

// Retrieve daily schedules
export const getSchedulesByDay = async (
    userId,
    day
) => {
    if (!isValidDay(day)) {
        throw createError("Invalid day", 400);
    }

    return await Schedule.find({
        userId,
        day
    }).sort({
        startTime: 1
    });
};

// Update a class schedule
export const updateSchedule = async (
    userId,
    scheduleId,
    data
) => {
    validateBody(data);

    const schedule = await findOwnedSchedule(
        userId,
        scheduleId
    );

    const updatedData = {
        day: schedule.day,
        subject: schedule.subject,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        location: schedule.location,
        ...data
    };

    validateSchedule(updatedData);

    await checkOverlap(
        userId,
        updatedData.day,
        updatedData.startTime,
        updatedData.endTime,
        scheduleId
    );

    schedule.day = updatedData.day;
    schedule.subject = updatedData.subject.trim();
    schedule.startTime = updatedData.startTime;
    schedule.endTime = updatedData.endTime;
    schedule.location = updatedData.location.trim();

    await schedule.save();

    return schedule;
};

// Delete a class schedule
export const deleteSchedule = async (
    userId,
    scheduleId
) => {
    const schedule = await findOwnedSchedule(
        userId,
        scheduleId
    );

    await schedule.deleteOne();

    return {
        message: "Schedule deleted successfully"
    };
};

// Retrieve weekly timetable
export const getWeeklySchedule = async (userId) => {
    const schedules = await getSchedules(userId);

    const weeklySchedule = {};

    for (const day of DAYS) {
        weeklySchedule[day] = schedules.filter(
            schedule => schedule.day === day
        );
    }

    return weeklySchedule;
};

// Calculate travelling availability
export const getTravelAvailability = async (
    userId
) => {
    const user = await User.findById(userId);

    if (!user || !user.isActive) {
        throw createError("User not found", 404);
    }

    const weeklySchedule =
        await getWeeklySchedule(userId);

    const {
        maxWaitingTime = 30,
        arrivalBuffer = 15,
        morningRide = true,
        eveningRide = true
    } = user.preferences || {};

    const availability = [];

    for (const day of DAYS) {
        const schedules = weeklySchedule[day];

        // No class on this day
        if (schedules.length === 0) {
            availability.push({
                day,
                hasClass: false,
                firstClass: null,
                lastClass: null,
                morning: null,
                evening: null
            });

            continue;
        }

        // Identify first and last classes
        const firstClass = Math.min(
            ...schedules.map(schedule =>
                timeToMinutes(schedule.startTime)
            )
        );

        const lastClass = Math.max(
            ...schedules.map(schedule =>
                timeToMinutes(schedule.endTime)
            )
        );

        // Morning arrival window
        const latestArrival = Math.floor(
            firstClass - arrivalBuffer
        );

        const earliestArrival = Math.max(
            0,
            Math.ceil(
                latestArrival - maxWaitingTime
            )
        );

        // Evening departure window
        const earliestDeparture = lastClass;

        const latestDeparture = Math.min(
            1439,
            Math.floor(
                lastClass + maxWaitingTime
            )
        );

        availability.push({
            day,
            hasClass: true,
            firstClass: minutesToTime(firstClass),
            lastClass: minutesToTime(lastClass),

            morning:
                morningRide &&
                latestArrival >= earliestArrival
                    ? {
                        earliestArrival:
                            minutesToTime(
                                earliestArrival
                            ),

                        latestArrival:
                            minutesToTime(
                                latestArrival
                            )
                    }
                    : null,

            evening: eveningRide
                ? {
                    earliestDeparture:
                        minutesToTime(
                            earliestDeparture
                        ),

                    latestDeparture:
                        minutesToTime(
                            latestDeparture
                        )
                }
                : null
        });
    }

    return {
        userId: user._id,
        residentialArea: user.residentialArea,
        role: user.role,
        availability
    };
};