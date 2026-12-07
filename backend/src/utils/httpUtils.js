export const createError = (message, status) => {
    const error = new Error(message);
    error.status = status;

    return error;
};

export const handleError = (res, error) => {
    if (error.code === 11000) {
        return res.status(409).json({
            error: "Duplicate record"
        });
    }

    if (
        error.name === "ValidationError" ||
        error.name === "CastError"
    ) {
        return res.status(400).json({
            error: error.message
        });
    }

    if (error.status) {
        return res.status(error.status).json({
            error: error.message
        });
    }

    console.error(error);

    return res.status(500).json({
        error: "Internal server error"
    });
};