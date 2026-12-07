import * as vehicleService
    from "../services/vehicleService.js";

import { handleError } from "../utils/httpUtils.js";

// POST /api/vehicles
export const registerVehicle = async (req, res) => {
    try {
        const vehicle =
            await vehicleService.registerVehicle(
                req.user._id,
                req.body
            );

        res.status(201).json({
            message: "Vehicle registered successfully",
            vehicle
        });

    } catch (error) {
        handleError(res, error);
    }
};

// GET /api/vehicles
export const getVehicles = async (req, res) => {
    try {
        const vehicles =
            await vehicleService.getVehicles(
                req.user._id
            );

        res.status(200).json(vehicles);

    } catch (error) {
        handleError(res, error);
    }
};

// PUT /api/vehicles/:id
export const updateVehicle = async (req, res) => {
    try {
        const vehicle =
            await vehicleService.updateVehicle(
                req.user._id,
                req.params.id,
                req.body
            );

        res.status(200).json({
            message: "Vehicle updated successfully",
            vehicle
        });

    } catch (error) {
        handleError(res, error);
    }
};

// DELETE /api/vehicles/:id
export const deleteVehicle = async (req, res) => {
    try {
        const result =
            await vehicleService.deleteVehicle(
                req.user._id,
                req.params.id
            );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
};