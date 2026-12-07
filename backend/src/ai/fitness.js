import {
    getGroupWindow,
    repairChromosome
} from "./constraints.js";

import {
    timeToMinutes,
    minutesToTime
} from "../utils/timeUtils.js";

// Evaluate one chromosome
export const evaluateFitness = (
    chromosome,
    drivers,
    passengers
) => {
    const repaired = repairChromosome(
        chromosome,
        drivers,
        passengers
    );

    const groups = drivers.map(() => []);

    const unmatched = [];

    repaired.forEach((driverIndex, index) => {
        if (driverIndex === -1) {
            unmatched.push(passengers[index]);

        } else {
            groups[driverIndex].push(
                passengers[index]
            );
        }
    });

    let matchedCount = 0;
    let totalWaitingTime = 0;
    let vehiclesUsed = 0;
    let usedVehicleSeats = 0;

    const arrangements = [];

    groups.forEach((group, index) => {
        if (group.length === 0) {
            return;
        }

        const driver = drivers[index];

        const window = getGroupWindow(
            driver,
            group
        );

        // Latest arrival minimizes morning waiting
        // Earliest departure minimizes evening waiting
        const selectedTime =
            driver.direction === "morning"
                ? window.latest
                : window.earliest;

        const members = [driver, ...group];

        let groupWaitingTime = 0;

        for (const member of members) {
            if (driver.direction === "morning") {
                groupWaitingTime +=
                    timeToMinutes(member.latestTime) -
                    selectedTime;

            } else {
                groupWaitingTime +=
                    selectedTime -
                    timeToMinutes(member.earliestTime);
            }
        }

        matchedCount += group.length;
        totalWaitingTime += groupWaitingTime;
        vehiclesUsed++;
        usedVehicleSeats += driver.availableSeats;

        arrangements.push({
            driverId: driver.userId,
            offerId: driver.id,
            passengerIds: group.map(
                passenger => passenger.userId
            ),
            requestIds: group.map(
                passenger => passenger.id
            ),
            day: driver.day,
            direction: driver.direction,
            residentialArea: driver.residentialArea,
            earliestTime: minutesToTime(
                window.earliest
            ),
            latestTime: minutesToTime(
                window.latest
            ),
            selectedTime: minutesToTime(
                selectedTime
            ),
            matchedPassengers: group.length,
            availableSeats: driver.availableSeats,
            waitingTime: groupWaitingTime
        });
    });

    const matchingRate = passengers.length > 0
        ? matchedCount / passengers.length * 100
        : 0;

    const occupancyRate = usedVehicleSeats > 0
        ? matchedCount / usedVehicleSeats * 100
        : 0;

    return {
        chromosome: repaired,
        arrangements,
        unmatched: unmatched.map(p => p.id),

        metrics: {
            totalDrivers: drivers.length,
            totalPassengers: passengers.length,
            matchedCount,
            unmatchedCount: unmatched.length,
            matchingRate: Number(
                matchingRate.toFixed(2)
            ),
            totalWaitingTime,
            averageWaitingTime:
                matchedCount + vehiclesUsed > 0
                    ? Number(
                        (
                            totalWaitingTime /
                            (matchedCount + vehiclesUsed)
                        ).toFixed(2)
                    )
                    : 0,
            vehiclesUsed,
            occupancyRate: Number(
                occupancyRate.toFixed(2)
            )
        }
    };
};

// Compare two solutions
// Negative means solution A is better
export const compareFitness = (a, b) => {
    const A = a.metrics;
    const B = b.metrics;

    // Priority 1: maximize matched passengers
    if (A.matchedCount !== B.matchedCount) {
        return B.matchedCount - A.matchedCount;
    }

    // Priority 2: minimize waiting
    if (
        A.totalWaitingTime !== B.totalWaitingTime
    ) {
        return A.totalWaitingTime - B.totalWaitingTime;
    }

    // Priority 3: minimize vehicles used
    return A.vehiclesUsed - B.vehiclesUsed;
};