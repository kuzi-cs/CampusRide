import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Create an error with an HTTP status code
const createError = (message, status) => {
    const error = new Error(message);
    error.status = status;

    return error;
};

// Generate JWT access token
const generateToken = (userId) => {
    return jwt.sign(
        { userId: userId.toString() },
        process.env.JWT_SECRET,
        {
            algorithm: "HS256",
            expiresIn: process.env.JWT_EXPIRES_IN || "1h"
        }
    );
};

// Return safe user information
const formatUser = (user) => {
    return {
        id: user._id,
        studentId: user.studentId,
        name: user.name,
        email: user.email,
        role: user.role,
        residentialArea: user.residentialArea,
        preferences: user.preferences,
        isActive: user.isActive
    };
};

// Register a new user
export const register = async (data) => {
    const {
        studentId,
        name,
        email,
        password,
        role = "passenger",
        residentialArea
    } = data || {};

    // Validate required fields
    const requiredFields = [
        studentId,
        name,
        email,
        password,
        residentialArea
    ];

    if (requiredFields.some(
        field => typeof field !== "string" || !field.trim()
    )) {
        throw createError(
            "All required fields must be provided",
            400
        );
    }

    // Validate email
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email.trim())) {
        throw createError("Invalid email address", 400);
    }

    // Validate password
    if (
        password.length < 8 ||
        Buffer.byteLength(password, "utf8") > 72
    ) {
        throw createError(
            "Password must be at least 8 characters and at most 72 bytes",
            400
        );
    }

    // Validate transportation role
    if (!["driver", "passenger", "both"].includes(role)) {
        throw createError("Invalid role", 400);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedStudentId = studentId.trim().toUpperCase();

    // Check duplicate account
    const existingUser = await User.findOne({
        $or: [
            { email: normalizedEmail },
            { studentId: normalizedStudentId }
        ]
    });

    if (existingUser) {
        throw createError(
            "Email or student ID already registered",
            409
        );
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Save user
    const user = await User.create({
        studentId: normalizedStudentId,
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role,
        residentialArea: residentialArea.trim()
    });

    return {
        user: formatUser(user),
        token: generateToken(user._id)
    };
};

// Login existing user
export const login = async (data) => {
    const { email, password } = data || {};

    if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        !email.trim() ||
        !password ||
        Buffer.byteLength(password, "utf8") > 72
    ) {
        throw createError(
            "Valid email and password are required",
            400
        );
    }

    // Retrieve user including password hash
    const user = await User.findOne({
        email: email.trim().toLowerCase()
    }).select("+passwordHash");

    if (!user || !user.isActive) {
        throw createError(
            "Invalid email or password",
            401
        );
    }

    // Verify password
    const isMatch = await bcrypt.compare(
        password,
        user.passwordHash
    );

    if (!isMatch) {
        throw createError(
            "Invalid email or password",
            401
        );
    }

    return {
        user: formatUser(user),
        token: generateToken(user._id)
    };
};