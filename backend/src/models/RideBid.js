import mongoose from 'mongoose';
const { Schema } = mongoose;
const sen = { type: Number, required: true, min: 0, validate: Number.isSafeInteger };
const schema = new Schema({
  requestId: { type: Schema.Types.ObjectId, ref: 'RideRequest', required: true, unique: true },
  passengerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  distanceKm: { type: Number, required: true, min: 0.01, max: 1000 },
  suggestedMinSen: sen,
  suggestedMaxSen: sen,
  bidSen: sen,
  revision: { type: Number, required: true, min: 1 },
  acceptanceCount: { type: Number, default: 0, min: 0 }
}, { timestamps: true });
export default mongoose.models.RideBid || mongoose.model('RideBid', schema);
