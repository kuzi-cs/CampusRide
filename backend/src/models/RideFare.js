import mongoose from 'mongoose';
const { Schema } = mongoose;
const sen = { type: Number, required: true, min: 0, validate: Number.isSafeInteger };
const fare = new Schema({
  requestId: { type: Schema.Types.ObjectId, ref: 'RideRequest', required: true },
  passengerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  passengerName: { type: String, required: true },
  distanceKm: { type: Number, required: true, min: 0.01, max: 1000 },
  suggestedMinSen: sen,
  suggestedMaxSen: sen,
  bidSen: sen,
  revision: { type: Number, required: true, min: 1 }
}, { _id: false });
// Historical price snapshot. Cancelling or editing a later bid cannot change it.
const schema = new Schema({
  rideId: { type: Schema.Types.ObjectId, ref: 'CarpoolRide', required: true, unique: true },
  driverId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  fares: { type: [fare], required: true, validate: a => a.length > 0 }
}, { timestamps: true });
schema.index({ 'fares.passengerId': 1 });
export default mongoose.models.RideFare || mongoose.model('RideFare', schema);
