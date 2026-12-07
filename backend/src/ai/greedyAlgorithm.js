import {
    canAssign
} from "./constraints.js";

import {
    evaluateFitness
} from "./fitness.js";

export const greedyAlgorithm = (
    drivers,
    passengers
) => {
    const startTime = performance.now();

    const chromosome = new Array(
        passengers.length
    ).fill(-1);

    const groups = drivers.map(() => []);

    const assignedUsers = new Set();

    for (let i = 0; i < passengers.length; i++) {
        const passenger = passengers[i];

        if (assignedUsers.has(passenger.userId)) {
            continue;
        }

        for (let j = 0; j < drivers.length; j++) {
            const driver = drivers[j];

            if (
                canAssign(
                    driver,
                    passenger,
                    groups[j]
                )
            ) {
                chromosome[i] = j;

                groups[j].push(passenger);

                assignedUsers.add(
                    passenger.userId
                );

                break;
            }
        }
    }

    const result = evaluateFitness(
        chromosome,
        drivers,
        passengers
    );

    return {
        algorithm: "greedy-baseline",
        ...result,
        executionTimeMs: Number(
            (performance.now() - startTime)
                .toFixed(3)
        )
    };
};