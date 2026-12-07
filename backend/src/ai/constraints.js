import {
    timeToMinutes
} from "../utils/timeUtils.js";

// Normalize residential area
const normalizeArea = (area) => {
    return area.trim().toLowerCase();
};

// Check individual driver-passenger compatibility
export const isCompatible = (driver, passenger) => {
    if (driver.userId === passenger.userId) {
        return false;
    }

    if (driver.day !== passenger.day) {
        return false;
    }

    if (driver.direction !== passenger.direction) {
        return false;
    }

    if (
        normalizeArea(driver.residentialArea) !==
        normalizeArea(passenger.residentialArea)
    ) {
        return false;
    }

    const start = Math.max(
        timeToMinutes(driver.earliestTime),
        timeToMinutes(passenger.earliestTime)
    );

    const end = Math.min(
        timeToMinutes(driver.latestTime),
        timeToMinutes(passenger.latestTime)
    );

    return start <= end;
};

// Calculate common time window for entire group
export const getGroupWindow = (
    driver,
    passengers
) => {
    let earliest = timeToMinutes(
        driver.earliestTime
    );

    let latest = timeToMinutes(
        driver.latestTime
    );

    for (const passenger of passengers) {
        earliest = Math.max(
            earliest,
            timeToMinutes(passenger.earliestTime)
        );

        latest = Math.min(
            latest,
            timeToMinutes(passenger.latestTime)
        );
    }

    if (earliest > latest) {
        return null;
    }

    return { earliest, latest };
};

// Check whether passenger can join a group
export const canAssign = (
    driver,
    passenger,
    group
) => {
    if (group.length >= driver.availableSeats) {
        return false;
    }

    if (!isCompatible(driver, passenger)) {
        return false;
    }

    if (group.some(
        member => member.userId === passenger.userId
    )) {
        return false;
    }

    const window = getGroupWindow(
        driver,
        [...group, passenger]
    );

    return window !== null;
};

// Generate compatible driver indices
export const getCandidates = (
    drivers,
    passengers
) => {
    return passengers.map(passenger => {
        const candidates = [];

        drivers.forEach((driver, index) => {
            if (isCompatible(driver, passenger)) {
                candidates.push(index);
            }
        });

        return candidates;
    });
};

// Repair invalid chromosome
export const repairChromosome = (
    chromosome,
    drivers,
    passengers
) => {
    const repaired = new Array(
        passengers.length
    ).fill(-1);

    const groups = drivers.map(() => []);
    const assignedUsers = new Set();

    // Process existing assignments
    for (let i = 0; i < passengers.length; i++) {
        const driverIndex = chromosome[i];

        if (
            !Number.isInteger(driverIndex) ||
            driverIndex < 0 ||
            driverIndex >= drivers.length
        ) {
            continue;
        }

        const passenger = passengers[i];
        const driver = drivers[driverIndex];

        if (assignedUsers.has(passenger.userId)) {
            continue;
        }

        if (
            canAssign(
                driver,
                passenger,
                groups[driverIndex]
            )
        ) {
            repaired[i] = driverIndex;

            groups[driverIndex].push(passenger);

            assignedUsers.add(passenger.userId);
        }
    }

    return repaired;
};