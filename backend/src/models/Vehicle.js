import mongoose from "mongoose";

const vehicleSchema = new mongoose.Schema(
    {
        ownerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        plateNumber: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true
        },

        brand: {
            type: String,
            required: true,
            trim: true
        },

        model: {
            type: String,
            required: true,
            trim: true
        },

        color: {
            type: String,
            required: true,
            trim: true
        },

        passengerCapacity: {
            type: Number,
            required: true,
            min: 1,
            max: 7,
            validate: Number.isInteger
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

const Vehicle = mongoose.model(
    "Vehicle",
    vehicleSchema
);

export default Vehicle;