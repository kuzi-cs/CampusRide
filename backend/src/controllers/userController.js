import * as userService from "../services/userService.js";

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

// GET /api/users/me
export const getProfile = async (req, res) => {
    try {
        const user = await userService.getProfile(
            req.user._id
        );

        res.status(200).json(user);

    } catch (error) {
        handleError(res, error);
    }
};

// PUT /api/users/me
export const updateProfile = async (req, res) => {
    try {
        const user = await userService.updateProfile(
            req.user._id,
            req.body
        );

        res.status(200).json({
            message: "Profile updated successfully",
            user
        });

    } catch (error) {
        handleError(res, error);
    }
};

// PUT /api/users/me/password
export const changePassword = async (req, res) => {
    try {
        const result = await userService.changePassword(
            req.user._id,
            req.body
        );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/users/me/preferences
export const getPreferences = async (req, res) => {
    try {
        const preferences =
            await userService.getPreferences(
                req.user._id
            );

        res.status(200).json(preferences);

    } catch (error) {
        handleError(res, error);
    }
};

// PUT /api/users/me/preferences
export const updatePreferences = async (req, res) => {
    try {
        const preferences =
            await userService.updatePreferences(
                req.user._id,
                req.body
            );

        res.status(200).json({
            message: "Preferences updated successfully",
            preferences
        });

    } catch (error) {
        handleError(res, error);
    }
};