import * as scheduleService
    from "../services/scheduleService.js";

// Handle service errors
const handleError = (res, error) => {
    if (error.name === "ValidationError") {
        return res.status(400).json({
            error: error.message
        });
    }

    if (error.status) {
        return res.status(error.status).json({
            error: error.message
        });
    }

    console.error(error);

    return res.status(500).json({
        error: "Internal server error"
    });
};

// POST /api/schedules
export const addSchedule = async (req, res) => {
    try {
        const schedule =
            await scheduleService.addSchedule(
                req.user._id,
                req.body
            );

        res.status(201).json({
            message: "Schedule added successfully",
            schedule
        });

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/schedules
export const getSchedules = async (req, res) => {
    try {
        const schedules =
            await scheduleService.getSchedules(
                req.user._id
            );

        res.status(200).json(schedules);

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/schedules/:id
export const getScheduleById = async (req, res) => {
    try {
        const schedule =
            await scheduleService.getScheduleById(
                req.user._id,
                req.params.id
            );

        res.status(200).json(schedule);

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/schedules/day/:day
export const getSchedulesByDay = async (req, res) => {
    try {
        const schedules =
            await scheduleService.getSchedulesByDay(
                req.user._id,
                req.params.day
            );

        res.status(200).json(schedules);

    } catch (error) {
        handleError(res, error);
    }
};

// PUT /api/schedules/:id
export const updateSchedule = async (req, res) => {
    try {
        const schedule =
            await scheduleService.updateSchedule(
                req.user._id,
                req.params.id,
                req.body
            );

        res.status(200).json({
            message: "Schedule updated successfully",
            schedule
        });

    } catch (error) {
        handleError(res, error);
    }
};

// DELETE /api/schedules/:id
export const deleteSchedule = async (req, res) => {
    try {
        const result =
            await scheduleService.deleteSchedule(
                req.user._id,
                req.params.id
            );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/schedules/weekly
export const getWeeklySchedule = async (req, res) => {
    try {
        const result =
            await scheduleService.getWeeklySchedule(
                req.user._id
            );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/schedules/availability
export const getTravelAvailability = async (
    req,
    res
) => {
    try {
        const result =
            await scheduleService.getTravelAvailability(
                req.user._id
            );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
};