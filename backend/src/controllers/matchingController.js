import {
    generateMatches
} from "../services/aiMatchingService.js";

import {
    handleError
} from "../utils/httpUtils.js";

// POST /api/ai/match
export const runMatching = async (req, res) => {
    try {
        const result = await generateMatches(
            req.user._id,
            req.body
        );

        res.status(200).json({
            message: "Matching completed successfully",
            ...result
        });

    } catch (error) {
        handleError(res, error);
    }
};