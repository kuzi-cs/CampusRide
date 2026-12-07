export const DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

// Validate HH:MM format
export const isValidTime = (time) => {
    return (
        typeof time === "string" &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    );
};

// Convert HH:MM into minutes
export const timeToMinutes = (time) => {
    if (!isValidTime(time)) {
        throw new Error("Invalid time format");
    }

    const [hours, minutes] = time
        .split(":")
        .map(Number);

    return hours * 60 + minutes;
};

// Convert minutes into HH:MM
export const minutesToTime = (minutes) => {
    minutes = Math.max(
        0,
        Math.min(1439, Math.round(minutes))
    );

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    return (
        String(hours).padStart(2, "0") +
        ":" +
        String(remainingMinutes).padStart(2, "0")
    );
};

// Check whether two time intervals overlap
export const isOverlapping = (
    start1,
    end1,
    start2,
    end2
) => {
    return (
        timeToMinutes(start1) < timeToMinutes(end2) &&
        timeToMinutes(end1) > timeToMinutes(start2)
    );
};

// Validate day of the week
export const isValidDay = (day) => {
    return DAYS.includes(day);
};