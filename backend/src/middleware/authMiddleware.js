import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";

const authenticate = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    // Check authorization header
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            error: "Authentication token required"
        });
    }

    const token = authHeader.split(" ")[1];

    let decoded;

    // Verify token
    try {
        decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            {
                algorithms: ["HS256"]
            }
        );

    } catch (error) {
        return res.status(401).json({
            error: error.name === "TokenExpiredError"
                ? "Token has expired"
                : "Invalid authentication token"
        });
    }

    if (!mongoose.isValidObjectId(decoded.userId)) {
        return res.status(401).json({
            error: "Invalid authentication token"
        });
    }

    try {
        // Retrieve authenticated user
        const user = await User.findById(decoded.userId);

        if (!user || !user.isActive) {
            return res.status(401).json({
                error: "User account unavailable"
            });
        }

        req.user = user;

        next();

    } catch (error) {
        next(error);
    }
};

export default authenticate;