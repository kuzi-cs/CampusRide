import mongoose from "mongoose";

const preferenceSchema = new mongoose.Schema(
    {
        maxWaitingTime: {
            type: Number,
            min: 0,
            max: 120,
            default: 30
        },

        maxPickupDistance: {
            type: Number,
            min: 0.5,
            max: 20,
            default: 3
        },

        maxDetourTime: {
            type: Number,
            min: 0,
            max: 60,
            default: 15
        },

        arrivalBuffer: {
            type: Number,
            min: 0,
            max: 60,
            default: 15
        },

        morningRide: {
            type: Boolean,
            default: true
        },

        eveningRide: {
            type: Boolean,
            default: true
        }
    },
    {
        _id: false
    }
);

const userSchema = new mongoose.Schema(
    {
        studentId: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        },

        passwordHash: {
            type: String,
            required: true,
            select: false
        },

        role: {
            type: String,
            enum: ["driver", "passenger", "both"],
            default: "passenger"
        },

        residentialArea: {
            type: String,
            required: true,
            trim: true
        },

        preferences: {
            type: preferenceSchema,
            default: () => ({})
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

const User = mongoose.model("User", userSchema);

export default User;