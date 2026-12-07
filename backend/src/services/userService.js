import bcrypt from "bcryptjs";
import User from "../models/User.js";

// Create HTTP error
const createError = (message, status) => {
    const error = new Error(message);
    error.status = status;

    return error;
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
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    };
};

// Find active user
const findUser = async (userId) => {
    const user = await User.findById(userId);

    if (!user || !user.isActive) {
        throw createError("User not found", 404);
    }

    return user;
};

// Retrieve student profile
export const getProfile = async (userId) => {
    const user = await findUser(userId);

    return formatUser(user);
};

// Update student profile
export const updateProfile = async (userId, data) => {
    const user = await findUser(userId);

    const allowedFields = [
        "name",
        "role",
        "residentialArea"
    ];

    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) ||
        Object.keys(data).length === 0
    ) {
        throw createError("Profile data is required", 400);
    }

    // Validate editable fields
    for (const field of Object.keys(data)) {
        if (!allowedFields.includes(field)) {
            throw createError(
                `Cannot update field: ${field}`,
                400
            );
        }

        if (
            typeof data[field] !== "string" ||
            !data[field].trim()
        ) {
            throw createError(
                `Invalid value for ${field}`,
                400
            );
        }
    }

    // Update name
    if (data.name !== undefined) {
        user.name = data.name.trim();
    }

    // Update residential area
    if (data.residentialArea !== undefined) {
        user.residentialArea =
            data.residentialArea.trim();
    }

    // Update transportation role
    if (data.role !== undefined) {
        const validRoles = [
            "driver",
            "passenger",
            "both"
        ];

        if (!validRoles.includes(data.role)) {
            throw createError("Invalid role", 400);
        }

        user.role = data.role;
    }

    await user.save();

    return formatUser(user);
};

// Change account password
export const changePassword = async (
    userId,
    data
) => {
    const {
        currentPassword,
        newPassword
    } = data || {};

    if (
        typeof currentPassword !== "string" ||
        typeof newPassword !== "string" ||
        !currentPassword ||
        !newPassword ||
        Buffer.byteLength(currentPassword, "utf8") > 72
    ) {
        throw createError(
            "Valid current and new passwords are required",
            400
        );
    }

    if (
        newPassword.length < 8 ||
        Buffer.byteLength(newPassword, "utf8") > 72 ||
        !newPassword.trim()
    ) {
        throw createError(
            "New password must be at least 8 characters and at most 72 bytes",
            400
        );
    }

    const user = await User.findById(userId)
        .select("+passwordHash");

    if (!user || !user.isActive) {
        throw createError("User not found", 404);
    }

    // Verify current password
    const isMatch = await bcrypt.compare(
        currentPassword,
        user.passwordHash
    );

    if (!isMatch) {
        throw createError(
            "Current password is incorrect",
            401
        );
    }

    // Prevent reuse of current password
    if (currentPassword === newPassword) {
        throw createError(
            "New password must be different",
            400
        );
    }

    // Hash and save new password
    user.passwordHash = await bcrypt.hash(
        newPassword,
        12
    );

    await user.save();

    return {
        message: "Password changed successfully"
    };
};

// Retrieve transportation preferences
export const getPreferences = async (userId) => {
    const user = await findUser(userId);

    return user.preferences;
};

// Update transportation preferences
export const updatePreferences = async (
    userId,
    data
) => {
    const user = await findUser(userId);

    const numericFields = {
        maxWaitingTime: { min: 0, max: 120 },
        maxPickupDistance: { min: 0.5, max: 20 },
        maxDetourTime: { min: 0, max: 60 },
        arrivalBuffer: { min: 0, max: 60 }
    };

    const booleanFields = [
        "morningRide",
        "eveningRide"
    ];

    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) ||
        Object.keys(data).length === 0
    ) {
        throw createError(
            "Preference data is required",
            400
        );
    }

    // Validate and update preferences
    for (const [field, value] of Object.entries(data)) {

        if (Object.hasOwn(numericFields, field)) {
            const { min, max } = numericFields[field];

            if (
                typeof value !== "number" ||
                !Number.isFinite(value) ||
                value < min ||
                value > max
            ) {
                throw createError(
                    `${field} must be between ${min} and ${max}`,
                    400
                );
            }

            user.preferences[field] = value;

        } else if (booleanFields.includes(field)) {

            if (typeof value !== "boolean") {
                throw createError(
                    `${field} must be true or false`,
                    400
                );
            }

            user.preferences[field] = value;

        } else {
            throw createError(
                `Unknown preference: ${field}`,
                400
            );
        }
    }

    await user.save();

    return user.preferences;
};