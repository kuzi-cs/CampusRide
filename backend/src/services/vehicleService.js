import mongoose from "mongoose";

import Vehicle from "../models/Vehicle.js";
import RideOffer from "../models/RideOffer.js";
import User from "../models/User.js";

import { createError } from "../utils/httpUtils.js";

const allowedFields = [
    "plateNumber",
    "brand",
    "model",
    "color",
    "passengerCapacity"
];

// Verify driver role
const verifyDriver = async (userId) => {
    const user = await User.findById(userId);

    if (!user || !user.isActive) {
        throw createError("User not found", 404);
    }

    if (!["driver", "both"].includes(user.role)) {
        throw createError(
            "Only drivers can register vehicles",
            403
        );
    }
};

// Validate vehicle data
const validateVehicle = (data) => {
    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) ||
        Object.keys(data).length === 0
    ) {
        throw createError(
            "Vehicle data is required",
            400
        );
    }

    for (const [field, value] of Object.entries(data)) {
        if (!allowedFields.includes(field)) {
            throw createError(
                `Cannot update field: ${field}`,
                400
            );
        }

        if (field === "passengerCapacity") {
            if (
                !Number.isInteger(value) ||
                value < 1 ||
                value > 7
            ) {
                throw createError(
                    "Passenger capacity must be between 1 and 7",
                    400
                );
            }

        } else if (
            typeof value !== "string" ||
            !value.trim() ||
            value.trim().length > 100
        ) {
            throw createError(
                `Invalid ${field}`,
                400
            );
        }
    }
};

// Normalize registration number
const normalizePlate = (plateNumber) => {
    return plateNumber
        .replace(/\s+/g, "")
        .toUpperCase();
};

// Find vehicle owned by student
export const findOwnedVehicle = async (
    userId,
    vehicleId
) => {
    if (!mongoose.isValidObjectId(vehicleId)) {
        throw createError("Invalid vehicle ID", 400);
    }

    const vehicle = await Vehicle.findOne({
        _id: vehicleId,
        ownerId: userId,
        isActive: true
    });

    if (!vehicle) {
        throw createError("Vehicle not found", 404);
    }

    return vehicle;
};

// Register vehicle
export const registerVehicle = async (
    userId,
    data
) => {
    await verifyDriver(userId);

    validateVehicle(data);

    for (const field of allowedFields) {
        if (data[field] === undefined) {
            throw createError(
                `${field} is required`,
                400
            );
        }
    }

    const plateNumber = normalizePlate(
        data.plateNumber
    );

    const existing = await Vehicle.findOne({
        plateNumber
    });

    if (existing) {
        throw createError(
            "Vehicle registration number already exists",
            409
        );
    }

    return await Vehicle.create({
        ownerId: userId,
        plateNumber,
        brand: data.brand.trim(),
        model: data.model.trim(),
        color: data.color.trim(),
        passengerCapacity: data.passengerCapacity
    });
};

// Retrieve own vehicles
export const getVehicles = async (userId) => {
    return await Vehicle.find({
        ownerId: userId,
        isActive: true
    }).sort({ createdAt: -1 });
};

// Update vehicle
export const updateVehicle = async (
    userId,
    vehicleId,
    data
) => {
    await verifyDriver(userId);

    validateVehicle(data);

    const vehicle = await findOwnedVehicle(
        userId,
        vehicleId
    );

    // Prevent capacity changes during active offers
    if (
        data.passengerCapacity !== undefined &&
        data.passengerCapacity !== vehicle.passengerCapacity
    ) {
        const activeOffer = await RideOffer.exists({
            vehicleId,
            status: {
                $in: ["open", "matched"]
            }
        });

        if (activeOffer) {
            throw createError(
                "Cancel active ride offers before changing capacity",
                409
            );
        }
    }

    for (const field of Object.keys(data)) {
        if (field === "plateNumber") {
            vehicle[field] = normalizePlate(data[field]);

        } else if (typeof data[field] === "string") {
            vehicle[field] = data[field].trim();

        } else {
            vehicle[field] = data[field];
        }
    }

    await vehicle.save();

    return vehicle;
};

// Deactivate vehicle
export const deleteVehicle = async (
    userId,
    vehicleId
) => {
    const vehicle = await findOwnedVehicle(
        userId,
        vehicleId
    );

    const activeOffer = await RideOffer.exists({
        vehicleId,
        status: {
            $in: ["open", "matched"]
        }
    });

    if (activeOffer) {
        throw createError(
            "Cancel active ride offers before removing vehicle",
            409
        );
    }

    vehicle.isActive = false;

    await vehicle.save();

    return {
        message: "Vehicle deactivated successfully"
    };
};