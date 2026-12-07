import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import connectDB from "../config/db.js";
import User from "../models/User.js";
import Schedule from "../models/Schedule.js";

dotenv.config();

const testDatabase = async () => {
    try {
        await connectDB();

        // Wait for unique indexes to be created
        await User.init();

        // Find an existing test user
        let user = await User.findOne({
            studentId: "TEST001"
        });

        // Create test user if not found
        if (!user) {
            const passwordHash = await bcrypt.hash(
                "TestPassword123!",
                10
            );

            user = await User.create({
                studentId: "TEST001",
                name: "Test Student",
                email: "test001@example.com",
                passwordHash: passwordHash,
                role: "passenger",
                residentialArea: "Area A"
            });
        }

        console.log("User:", user.name);
        console.log("User ID:", user._id.toString());

        // Find an existing test schedule
        let schedule = await Schedule.findOne({
            userId: user._id,
            day: "Monday",
            subject: "Artificial Intelligence"
        });

        // Create a test schedule if not found
        if (!schedule) {
            schedule = await Schedule.create({
                userId: user._id,
                day: "Monday",
                subject: "Artificial Intelligence",
                startTime: "09:00",
                endTime: "11:00",
                location: "Main Campus"
            });
        }

        console.log("Schedule:", schedule.subject);

        // Retrieve all schedules for the user
        const schedules = await Schedule.find({
            userId: user._id
        }).populate("userId", "name studentId");

        console.log(JSON.stringify(schedules, null, 2));

        console.log("Database test successful!");

    } catch (error) {
        console.error("Database test failed:", error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
};

testDatabase();