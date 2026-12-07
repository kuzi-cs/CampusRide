import {
    register,
    login
} from "../services/authService.js";

// Handle authentication errors
const handleError = (res, error) => {
    if (error.code === 11000) {
        return res.status(409).json({
            error: "Email or student ID already registered"
        });
    }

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

// POST /api/auth/register
export const registerUser = async (req, res) => {
    try {
        const result = await register(req.body);

        res.status(201).json({
            message: "Registration successful",
            ...result
        });

    } catch (error) {
        handleError(res, error);
    }
};

// POST /api/auth/login
export const loginUser = async (req, res) => {
    try {
        const result = await login(req.body);

        res.status(200).json({
            message: "Login successful",
            ...result
        });

    } catch (error) {
        handleError(res, error);
    }
};