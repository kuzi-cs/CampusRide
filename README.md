# CampusRide

CampusRide is a campus carpooling app. Students offer or request rides, passengers place fare bids, and an AI matching engine suggests compatible carpool groups based on schedules, residential area and seat capacity.

- **Mobile app:** React Native (Expo)
- **Backend API:** Node.js, Express, MongoDB Atlas (hosted on Vercel)
- **AI matching:** Genetic Algorithm compared against a Greedy baseline

---

## Live demo links

| Item | Link |
|------|------|
| Backend API | https://campus-ride-phi-ashen.vercel.app |
| API health check | https://campus-ride-phi-ashen.vercel.app/api/health |
| Mobile app (Expo Go) | `PASTE YOUR EXPO UPDATE LINK HERE` |

The health check should show `"status": "ok"` and `"database": "connected"`. The first request after a quiet period can take a few seconds while the server wakes up.

---

## How to test the app (for judges)

### 1. Open the app

1. Install **Expo Go** on your phone (App Store or Google Play).
2. Scan the QR code from the Expo link above, or open the link on your phone.
3. The app opens and connects to the live backend automatically.

### 2. Log in with a test account

| Role | Email | Password |
|------|-------|----------|
| Driver | `DRIVER_EMAIL` | `DRIVER_PASSWORD` |
| Passenger 1 | `PASSENGER1_EMAIL` | `PASSENGER1_PASSWORD` |
| Passenger 2 | `PASSENGER2_EMAIL` | `PASSENGER2_PASSWORD` |

You can also register a new account from the login screen.

### 3. Suggested test walkthrough

1. **Log in as the driver.** Open the **Carpool** tab, choose a day, direction and pickup location, select a vehicle, and press **Create offer**.
2. **Log in as a passenger** (use a second phone or log out first). Open **Carpool**, use the same day, direction and residential area, enter a trip distance and a bid price, and press **Request ride and submit bid**.
3. Press **Find compatible carpool** to run the **AI schedule matching**. It shows the matching rate and your personal match.
4. **Log back in as the driver.** Under **My offers**, press **View compatible passenger bids**, select the passengers you want, and press **Accept selected bids and create ride**.
5. **Log in as the passenger** and open **Rides** to confirm the ride.

Note: matching only pairs people with the same **day**, **direction** (to or from campus) and **residential area**, and with overlapping travel times. No payment is collected in this prototype.

---

## Features

- Registration and login with secure token authentication
- Weekly class schedule, with travel availability worked out automatically
- Vehicle management for drivers
- Ride offers (drivers) and ride requests (passengers)
- Fare estimate based on distance, with passenger bidding
- Driver chooses compatible passenger bids up to the available seats
- AI schedule matching: Genetic Algorithm with a Greedy baseline for comparison
- Ride confirmation and booking flow

---

## About the AI matching

The matching engine groups passengers with drivers while respecting:

- same day, direction and residential area
- overlapping time windows for every member of a group
- the driver's available seats
- one role per person per trip

Solutions are ranked by (1) the number of passengers matched, (2) the total waiting time, and (3) the number of vehicles used. The Genetic Algorithm starts from the Greedy solution and improves it through selection, crossover, mutation and repair. Both algorithms can be compared through the API.

---

## Run it locally (optional)

### Backend

```bash
cd backend
npm install
```

Create a `.env` file in `backend` (never commit it):

```
PORT=3000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=a_random_secret_of_at_least_64_characters
JWT_EXPIRES_IN=1h
```

Then start it:

```bash
npm start
```

### Mobile app

```bash
cd mobile
npm install
```

Create a `.env` file in `mobile`:

```
EXPO_PUBLIC_API_URL=https://campus-ride-phi-ashen.vercel.app/api
```

Then start Expo:

```bash
npx expo start -c
```

Scan the QR code with Expo Go.

---

## Troubleshooting

- **Health check says "disconnected":** wait a few seconds and refresh. The database connection is re-created on the first request after the server has been idle.
- **"No available drivers or passengers" when matching:** a matching driver offer and passenger request must both exist for the same day, direction and residential area.
- **Login fails:** check the email and password above, or register a new account.
