const ILMU_BASE_URL = "https://api.ilmu.ai/v1";
const ILMU_MODEL = process.env.ILMU_MODEL || "nemo-super";

/**
 * Ask ILMU to explain the deterministic matching result.
 * Only aggregate metrics and anonymised match summaries are sent; no names,
 * account IDs, phone numbers, exact addresses, or database records are sent.
 * ILMU is advisory only: it never creates, changes, or approves assignments.
 */
export const getIlmuMatchingInsights = async ({ result, day, direction }) => {
    if (!process.env.ILMU_API_KEY) {
        return {
            status: "not_configured",
            provider: "ILMU",
            message: "Set ILMU_API_KEY in the backend environment to enable AI matching insights."
        };
    }

    const safeSummary = {
        day,
        direction,
        metrics: result.metrics,
        matches: result.arrangements.map((group, index) => ({
            group: index + 1,
            passengerCount: group.matchedPassengers,
            availableSeats: group.availableSeats,
            selectedTime: group.selectedTime,
            earliestTime: group.earliestTime,
            latestTime: group.latestTime,
            waitingTime: group.waitingTime
        })),
        unmatchedCount: result.unmatched.length
    };

    try {
        const response = await fetch(`${ILMU_BASE_URL}/chat/completions`, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${process.env.ILMU_API_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: ILMU_MODEL,
                temperature: 0.2,
                max_tokens: 500,
                messages: [
                    {
                        role: "system",
                        content: [
                            "You are CampusRide's ride-matching assistant.",
                            "Explain the supplied matching results in clear, concise language.",
                            "Identify useful observations about passenger coverage, seat use, and waiting time.",
                            "If there are unmatched passengers, explain that no feasible assignment was produced for them.",
                            "Do not invent routes, distances, causes, or personal details.",
                            "Do not recommend violating seat capacity or time-window constraints.",
                            "The supplied assignments are final and deterministic; never claim to change or approve them.",
                            "Return 2 to 4 short bullet points."
                        ].join(" ")
                    },
                    {
                        role: "user",
                        content: JSON.stringify(safeSummary)
                    }
                ]
            }),
            signal: AbortSignal.timeout(15000)
        });

        if (!response.ok) {
            const detail = await response.text();
            console.error(`ILMU API returned ${response.status}: ${detail.slice(0, 300)}`);
            return {
                status: "unavailable",
                provider: "ILMU",
                message: "AI insights are temporarily unavailable. The standard matching result is still valid."
            };
        }

        const payload = await response.json();
        const explanation = payload?.choices?.[0]?.message?.content;

        if (typeof explanation !== "string" || !explanation.trim()) {
            throw new Error("ILMU returned an empty response");
        }

        return {
            status: "ok",
            provider: "ILMU",
            model: ILMU_MODEL,
            explanation: explanation.trim()
        };
    } catch (error) {
        console.error("ILMU matching insights failed:", error.message);
        return {
            status: "unavailable",
            provider: "ILMU",
            message: "AI insights are temporarily unavailable. The standard matching result is still valid."
        };
    }
};
