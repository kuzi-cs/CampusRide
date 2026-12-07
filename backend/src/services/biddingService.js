import mongoose from 'mongoose';
import RideBid from '../models/RideBid.js';
import RideFare from '../models/RideFare.js';
import { quoteFare, parseBid, rangeStatus, travelWindow, commonWindow } from '../utils/biddingUtils.js';

const id = value => String(value?._id ?? value);
const same = (a, b) => id(a) === id(b);
const area = value => String(value ?? '').trim().toLowerCase();
const models = () => Object.fromEntries(['User', 'Schedule', 'Vehicle', 'RideOffer', 'RideRequest', 'CarpoolRide', 'Booking'].map(name => [name, mongoose.model(name)]));
const read = (query, session) => (session ? query.session(session) : query).lean();
const validId = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const requireId = value => { if (!validId(value)) fail(400, 'Invalid record ID.'); };
const isDriver = user => user?.isActive && ['driver', 'both'].includes(user.role);
const isPassenger = user => user?.isActive && ['passenger', 'both'].includes(user.role);
const hasArea = (record, user) => area(record.residentialArea) !== '' && area(record.residentialArea) === area(user?.residentialArea);
const activeTrip = (M, userId, trip, session) => read(M.Booking.findOne({userId, day: trip.day, direction: trip.direction, isActive: true}), session);

async function transaction(work) {
  // MongoDB must be a replica set, as for the existing ride service.
  await Promise.all([RideBid.init(), RideFare.init()]);
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => { result = await work(session); });
    return result;
  } finally { await session.endSession(); }
}

async function currentWindow(M, user, trip, session) {
  const schedules = await read(M.Schedule.find({userId: user._id, day: trip.day}).select('startTime endTime'), session);
  return travelWindow(schedules, user.preferences, trip.direction);
}

async function offerContext(M, driverId, offerId, session) {
  const offer = await read(M.RideOffer.findOne({_id: offerId, driverId}), session);
  if (!offer) fail(404, 'Ride offer not found.');
  if (offer.status !== 'open') fail(409, 'This offer is not open.');
  const driver = await read(M.User.findById(driverId), session);
  if (!isDriver(driver) || !hasArea(offer, driver)) fail(409, 'Driver role or residential area changed. Recreate the offer.');
  const vehicle = await read(M.Vehicle.findOne({_id: offer.vehicleId, ownerId: driverId, isActive: true}), session);
  if (!vehicle || !Number.isInteger(offer.availableSeats) || offer.availableSeats < 1 || offer.availableSeats > vehicle.passengerCapacity) {
    fail(409, 'The vehicle or available seat count is no longer valid.');
  }
  if (await activeTrip(M, driverId, offer, session)) fail(409, 'You already have an active booking for this trip.');
  if (await read(M.RideRequest.findOne({passengerId: driverId, day: offer.day, direction: offer.direction, status: 'open'}), session)) {
    fail(409, 'Cancel your passenger request for this trip before accepting bids.');
  }
  const window = await currentWindow(M, driver, offer, session);
  if (!window) fail(409, 'Your timetable or preferences no longer allow this trip.');
  return {offer, driver, vehicle, window};
}

async function requestContext(M, request, session) {
  if (request?.status !== 'open') return null;
  const passenger = await read(M.User.findById(request.passengerId), session);
  if (!isPassenger(passenger) || !hasArea(request, passenger)) return null;
  if (await activeTrip(M, passenger._id, request, session)) return null;
  if (await read(M.RideOffer.findOne({driverId: passenger._id, day: request.day, direction: request.direction, status: 'open'}), session)) return null;
  const window = await currentWindow(M, passenger, request, session);
  return window ? {request, passenger, window} : null;
}

function compatible(offer, request) {
  return request && request.status === 'open' && !same(offer.driverId, request.passengerId)
    && offer.day === request.day && offer.direction === request.direction
    && area(offer.residentialArea) === area(request.residentialArea);
}

function bidData(bid) {
  return {requestId: bid.requestId, passengerId: bid.passengerId, distanceKm: bid.distanceKm,
    suggestedMinSen: bid.suggestedMinSen, suggestedMaxSen: bid.suggestedMaxSen,
    bidSen: bid.bidSen, revision: bid.revision,
    rangeStatus: rangeStatus(bid.bidSen, bid.suggestedMinSen, bid.suggestedMaxSen)};
}

export function getQuote(distanceKm) {
  try { return quoteFare(distanceKm); } catch (e) { fail(400, e.message); }
}

export async function myBids(passengerId) {
  const records = await RideBid.find({passengerId}).lean();
  return records.map(bidData);
}

export async function saveBid(passengerId, requestId, data = {}) {
  requireId(requestId);
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail(400, 'Invalid bid body.');
  let quote, bidSen;
  try { quote = quoteFare(data.distanceKm); bidSen = parseBid(data.bidRM); }
  catch (e) { fail(400, e.message); }
  return transaction(async session => {
    const M = models();
    const request = await read(M.RideRequest.findOne({_id: requestId, passengerId}), session);
    if (!request) fail(404, 'Ride request not found.');
    if (!(await requestContext(M, request, session))) fail(409, 'Only your eligible open ride request can receive a bid.');
    // Touch the request so a concurrent matching/cancellation write conflicts.
    const locked = await M.RideRequest.updateOne({_id: requestId, passengerId, status: 'open'}, {$currentDate: {updatedAt: true}}, {session, timestamps: false});
    if (locked.matchedCount !== 1) fail(409, 'The ride request is no longer open.');
    const bid = await RideBid.findOneAndUpdate({requestId, passengerId},
      {$set: {...quote, bidSen}, $inc: {revision: 1}, $setOnInsert: {acceptanceCount: 0}},
      {session, upsert: true, new: true, runValidators: true, setDefaultsOnInsert: false});
    return {message: 'Bid saved.', bid: bidData(bid)};
  });
}

export async function listCandidates(driverId, offerId) {
  requireId(offerId);
  const M = models();
  const {offer, window} = await offerContext(M, driverId, offerId);
  // Only requests with submitted bids appear. No price threshold is applied.
  const requests = await M.RideRequest.find({day: offer.day, direction: offer.direction, status: 'open'}).sort({_id: 1}).lean();
  const relevant = requests.filter(r => compatible(offer, r));
  const bids = await RideBid.find({requestId: {$in: relevant.map(r => r._id)}}).lean();
  const byRequest = new Map(bids.map(b => [id(b.requestId), b]));
  const candidates = [];
  for (const request of relevant) {
    const bid = byRequest.get(id(request._id));
    if (!bid || !same(bid.passengerId, request.passengerId)) continue;
    const ctx = await requestContext(M, request);
    if (!ctx) continue;
    const shared = commonWindow([window, ctx.window], offer.direction);
    if (!shared) continue;
    candidates.push({...bidData(bid), passengerName: ctx.passenger.name, pickupLocation: request.pickupLocation,
      ...ctx.window, sharedEarliestTime: shared.earliestTime, sharedLatestTime: shared.latestTime,
      selectedTime: shared.selectedTime, additionalWaitingMinutes: shared.additionalWaitingMinutes});
  }
  candidates.sort((a,b) => a.additionalWaitingMinutes - b.additionalWaitingMinutes || id(a.requestId).localeCompare(id(b.requestId)));
  return {offerId: offer._id, day: offer.day, direction: offer.direction, availableSeats: offer.availableSeats, ...window, candidates};
}

export async function acceptBids(driverId, offerId, data = {}) {
  requireId(offerId);
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail(400, 'Invalid selection body.');
  const selections = data.selections;
  if (!Array.isArray(selections) || selections.length < 1 || selections.length > 7 || selections.some(s => !s || !validId(s.requestId) || !Number.isSafeInteger(s.revision) || s.revision < 1)) {
    fail(400, 'Select at least one passenger bid using its current revision.');
  }
  if (new Set(selections.map(s => s.requestId.toLowerCase())).size !== selections.length) fail(400, 'Duplicate passenger request.');
  return transaction(async session => {
    const M = models();
    const {offer, window} = await offerContext(M, driverId, offerId, session);
    if (selections.length > offer.availableSeats) fail(409, 'Selected passengers exceed available seats.');
    const chosen = [];
    for (const selection of selections) {
      const request = await read(M.RideRequest.findById(selection.requestId), session);
      if (!compatible(offer, request)) fail(409, 'A selected request is no longer compatible or open. Refresh bids.');
      const ctx = await requestContext(M, request, session);
      if (!ctx) fail(409, 'A selected passenger is no longer eligible. Refresh bids.');
      const bid = await read(RideBid.findOne({requestId: request._id, passengerId: request.passengerId}), session);
      if (!bid || bid.revision !== selection.revision) fail(409, 'A passenger changed their bid. Refresh and review the new price.');
      if (chosen.some(c => same(c.request.passengerId, request.passengerId))) fail(409, 'The same passenger cannot occupy multiple seats.');
      chosen.push({...ctx, bid});
    }
    const group = commonWindow([window, ...chosen.map(c => c.window)], offer.direction);
    if (!group) fail(409, 'The selected passengers do not share a common travel window. Select a different group.');

    // Reserve the offer, requests and the exact reviewed bid revisions atomically.
    const offerUpdate = await M.RideOffer.updateOne({_id: offer._id, status: 'open'}, {$set: {status: 'matched'}}, {session});
    if (offerUpdate.modifiedCount !== 1) fail(409, 'Ride offer was already matched.');
    for (const c of chosen) {
      const requestUpdate = await M.RideRequest.updateOne({_id: c.request._id, status: 'open'}, {$set: {status: 'matched'}}, {session});
      if (requestUpdate.modifiedCount !== 1) fail(409, 'A passenger request was already matched.');
      const lock = await RideBid.updateOne({_id: c.bid._id, revision: c.bid.revision}, {$inc: {acceptanceCount: 1}}, {session});
      if (lock.modifiedCount !== 1) fail(409, 'A bid changed. Refresh bids.');
    }
    const [ride] = await M.CarpoolRide.create([{
      offerId: offer._id, driverId: offer.driverId, vehicleId: offer.vehicleId,
      passengerIds: chosen.map(c => c.request.passengerId), requestIds: chosen.map(c => c.request._id),
      day: offer.day, direction: offer.direction, residentialArea: offer.residentialArea,
      earliestTime: group.earliestTime, latestTime: group.latestTime, selectedTime: group.selectedTime,
      algorithm: 'driver-selection', status: 'proposed', isActive: true
    }], {session});
    const base = {rideId: ride._id, day: offer.day, direction: offer.direction, isActive: true};
    await M.Booking.create([{...base, userId: offer.driverId, role: 'driver', status: 'accepted', respondedAt: new Date()},
      ...chosen.map(c => ({...base, userId: c.request.passengerId, role: 'passenger', status: 'pending'}))], {session, ordered: true});
    const fares = chosen.map(c => {
      const {rangeStatus: ignored, ...fields} = bidData(c.bid);
      return {...fields, passengerName: c.passenger.name};
    });
    await RideFare.create([{rideId: ride._id, driverId: offer.driverId, fares}], {session});
    return {message: 'Bids accepted. Passengers must confirm the ride.', ride, fares};
  });
}

export async function myFares(userId) {
  const records = await RideFare.find({$or: [{driverId: userId}, {'fares.passengerId': userId}]}).lean();
  return records.map(r => ({rideId: r.rideId, fares: same(r.driverId, userId) ? r.fares : r.fares.filter(f => same(f.passengerId, userId))}));
}
