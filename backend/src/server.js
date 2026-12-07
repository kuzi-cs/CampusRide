import biddingRoutes from './routes/biddingRoutes.js';
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";

// Matching service
import { match } from "./services/matching.js";

// Routes
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import scheduleRoutes from "./routes/scheduleRoutes.js";
import vehicleRoutes from "./routes/vehicleRoutes.js";
import carpoolRoutes from "./routes/carpoolRoutes.js";

// Models
import User from "./models/User.js";
import Vehicle from "./models/Vehicle.js";
import RideOffer from "./models/RideOffer.js";
import RideRequest from "./models/RideRequest.js";

import matchingRoutes from "./routes/matchingRoutes.js";

import rideRoutes from "./routes/rideRoutes.js";

import CarpoolRide from "./models/CarpoolRide.js";
import Booking from "./models/Booking.js";

// Environment configuration
dotenv.config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

app.use(async (req, res, next) => {   // <-- this block
    try {
        await initDB();
        next();
    } catch (error) {
        console.error("Database init failed:", error.message);
        res.status(503).json({ error: "Service unavailable" });
    }
});

const PORT = Number(process.env.PORT || 3000);

// ...then your routes (health, auth, users, and so on)
app.get("/", (req, res) => {
    res.json({
        service: "CampusRide API",
        status: "running",
        health: "/api/health"
    });
});

// Health check API
app.get("/api/health", (req, res) => {
    const connected = mongoose.connection.readyState === 1;

    res.status(connected ? 200 : 503).json({
        status: connected ? "ok" : "unavailable",
        service: "CampusRide",
        database: connected ? "connected" : "disconnected"
    });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// User routes
app.use("/api/users", userRoutes);

// Schedule routes
app.use("/api/schedules", scheduleRoutes);

// Vehicle routes
app.use("/api/vehicles", vehicleRoutes);

// AI matching routes
app.use("/api/ai", matchingRoutes);

// Preliminary matching API
app.post("/api/matches", (req, res) => {
    try {
        res.json(match(req.body));

    } catch (error) {
        res.status(400).json({
            error: error.message
        });
    }
});

// Ride management routes
app.use('/api', biddingRoutes);
app.use("/api", rideRoutes);

// Carpool offer and request routes
app.use("/api", carpoolRoutes);

// Handle unknown routes
app.use((req, res) => {
    res.status(404).json({
        error: "Route not found"
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    console.error(err.message);

    const status = err.status || 500;

    res.status(status >= 400 && status <= 599 ? status : 500)
        .json({
            error: status === 400
                ? "Invalid request"
                : status === 413
                    ? "Request body too large"
                    : "Server error"
        });
});

// Connect database and start server
let dbReady = null;

const initDB = () => {
    if (!dbReady || ![1, 2].includes(mongoose.connection.readyState)) {
        dbReady = (async () => {
            if (
                !process.env.JWT_SECRET ||
                process.env.JWT_SECRET.length < 64 ||
                process.env.JWT_SECRET === "YOUR_GENERATED_SECRET_HERE"
            ) {
                throw new Error("A strong JWT_SECRET must be configured");
            }

            await connectDB();

            await Promise.all([
                User.init(),
                Vehicle.init(),
                RideOffer.init(),
                RideRequest.init(),
                CarpoolRide.init(),
                Booking.init()
            ]);
        })().catch((error) => {
            dbReady = null; // allow retry on next request
            throw error;
        });
    }

    return dbReady;
};

export default app;

// Local development only
if (!process.env.VERCEL) {
    initDB()
        .then(() => {
            app.listen(PORT, "0.0.0.0", () => {
                console.log(`CampusRide listening on port ${PORT}`);
            });
        })
        .catch((error) => {
            console.error("Server startup failed:", error.message);
            process.exit(1);
        });
}

