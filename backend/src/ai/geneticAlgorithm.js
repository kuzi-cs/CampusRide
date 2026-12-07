import {
    canAssign,
    getCandidates,
    repairChromosome
} from "./constraints.js";

import {
    evaluateFitness,
    compareFitness
} from "./fitness.js";

import {
    greedyAlgorithm
} from "./greedyAlgorithm.js";

export const DEFAULT_CONFIG = {
    populationSize: 40,
    generations: 60,
    mutationRate: 0.10,
    crossoverRate: 0.80,
    tournamentSize: 3,
    elitism: 2,
    seed: 42
};

// Seeded pseudo-random number generator
const createRandom = (seed) => {
    let state = seed >>> 0;

    return () => {
        state = (
            Math.imul(1664525, state) +
            1013904223
        ) >>> 0;

        return state / 4294967296;
    };
};

// Random integer from 0 to max - 1
const randomInt = (max, random) => {
    return Math.floor(random() * max);
};

// Shuffle array using Fisher-Yates
const shuffle = (array, random) => {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
        const j = randomInt(i + 1, random);

        [result[i], result[j]] = [
            result[j],
            result[i]
        ];
    }

    return result;
};

// Create random feasible chromosome
const createChromosome = (
    drivers,
    passengers,
    candidates,
    random
) => {
    const chromosome = new Array(
        passengers.length
    ).fill(-1);

    const groups = drivers.map(() => []);

    const order = shuffle(
        passengers.map((_, i) => i),
        random
    );

    const assignedUsers = new Set();

    for (const passengerIndex of order) {
        const passenger =
            passengers[passengerIndex];

        if (assignedUsers.has(passenger.userId)) {
            continue;
        }

        const options = shuffle(
            candidates[passengerIndex],
            random
        );

        for (const driverIndex of options) {
            if (
                canAssign(
                    drivers[driverIndex],
                    passenger,
                    groups[driverIndex]
                )
            ) {
                chromosome[passengerIndex] =
                    driverIndex;

                groups[driverIndex].push(
                    passenger
                );

                assignedUsers.add(
                    passenger.userId
                );

                break;
            }
        }
    }

    return chromosome;
};

// Tournament selection
const selectParent = (
    population,
    tournamentSize,
    random
) => {
    let best = null;

    for (let i = 0; i < tournamentSize; i++) {
        const candidate = population[
            randomInt(population.length, random)
        ];

        if (
            !best ||
            compareFitness(candidate, best) < 0
        ) {
            best = candidate;
        }
    }

    return best.chromosome;
};

// Single-point crossover
const crossover = (
    parentA,
    parentB,
    crossoverRate,
    random
) => {
    if (
        parentA.length < 2 ||
        random() >= crossoverRate
    ) {
        return [...parentA];
    }

    const point = 1 + randomInt(
        parentA.length - 1,
        random
    );

    return [
        ...parentA.slice(0, point),
        ...parentB.slice(point)
    ];
};

// Random mutation
const mutate = (
    chromosome,
    candidates,
    mutationRate,
    random
) => {
    const mutated = [...chromosome];

    for (let i = 0; i < mutated.length; i++) {
        if (random() < mutationRate) {
            const options = [
                -1,
                ...candidates[i]
            ];

            mutated[i] = options[
                randomInt(options.length, random)
            ];
        }
    }

    return mutated;
};

// Validate experimental parameters
const validateConfig = (config) => {
    const integerRanges = {
        populationSize: [4, 100],
        generations: [1, 200],
        tournamentSize: [2, config.populationSize],
        elitism: [1, config.populationSize - 1],
        seed: [0, 4294967295]
    };

    for (
        const [key, [min, max]]
        of Object.entries(integerRanges)
    ) {
        if (
            !Number.isInteger(config[key]) ||
            config[key] < min ||
            config[key] > max
        ) {
            throw new Error(
                `${key} must be between ${min} and ${max}`
            );
        }
    }

    for (
        const key of [
            "mutationRate",
            "crossoverRate"
        ]
    ) {
        if (
            typeof config[key] !== "number" ||
            !Number.isFinite(config[key]) ||
            config[key] < 0 ||
            config[key] > 1
        ) {
            throw new Error(
                `${key} must be between 0 and 1`
            );
        }
    }
};

// Main Genetic Algorithm
export const geneticAlgorithm = (
    drivers,
    passengers,
    options = {}
) => {
    const startTime = performance.now();

    const config = {
        ...DEFAULT_CONFIG,
        ...options
    };

    validateConfig(config);

    const random = createRandom(config.seed);

    const candidates = getCandidates(
        drivers,
        passengers
    );

    // Include greedy solution in initial population
    const baseline = greedyAlgorithm(
        drivers,
        passengers
    );

    let population = [
        evaluateFitness(
            baseline.chromosome,
            drivers,
            passengers
        )
    ];

    // Initialize remaining population
    while (
        population.length < config.populationSize
    ) {
        const chromosome = createChromosome(
            drivers,
            passengers,
            candidates,
            random
        );

        population.push(
            evaluateFitness(
                chromosome,
                drivers,
                passengers
            )
        );
    }

    population.sort(compareFitness);

    let best = population[0];

    const history = [
        {
            generation: 0,
            ...best.metrics
        }
    ];

    // Evolutionary process
    for (
        let generation = 1;
        generation <= config.generations;
        generation++
    ) {
        population.sort(compareFitness);

        // Preserve elite solutions
        const nextPopulation = population.slice(
            0,
            config.elitism
        );

        while (
            nextPopulation.length <
            config.populationSize
        ) {
            const parentA = selectParent(
                population,
                config.tournamentSize,
                random
            );

            const parentB = selectParent(
                population,
                config.tournamentSize,
                random
            );

            let child = crossover(
                parentA,
                parentB,
                config.crossoverRate,
                random
            );

            child = mutate(
                child,
                candidates,
                config.mutationRate,
                random
            );

            child = repairChromosome(
                child,
                drivers,
                passengers
            );

            nextPopulation.push(
                evaluateFitness(
                    child,
                    drivers,
                    passengers
                )
            );
        }

        population = nextPopulation;

        population.sort(compareFitness);

        if (
            compareFitness(
                population[0],
                best
            ) < 0
        ) {
            best = population[0];
        }

        history.push({
            generation,
            ...best.metrics
        });
    }

    return {
        algorithm: "genetic-algorithm",
        config,
        ...best,
        history,
        executionTimeMs: Number(
            (performance.now() - startTime)
                .toFixed(3)
        )
    };
};