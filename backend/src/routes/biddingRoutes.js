import express from 'express';
import authenticate from '../middleware/authMiddleware.js';
import { getQuote, myBids, saveBid, listCandidates, acceptBids, myFares } from '../services/biddingService.js';
const router = express.Router();
const userId = req => req.user?._id ?? req.user?.id ?? req.user?.userId;
const handler = fn => async (req, res) => {
  try {
    if (!userId(req)) return res.status(401).json({error: 'Authentication required.'});
    const result = await fn(req, userId(req));
    return res.json(result);
  } catch (e) {
    if (Number.isInteger(e.status) && e.status >= 400 && e.status < 500) return res.status(e.status).json({error: e.message});
    if (e.code === 11000) return res.status(409).json({error: 'A conflicting bid or active booking exists. Refresh and retry.'});
    console.error('Bidding API:', e);
    return res.status(500).json({error: 'Bidding operation failed. Check the backend console.'});
  }
};
router.use('/bidding', authenticate);
router.get('/bidding/quote', handler(req => getQuote(req.query.distanceKm)));
router.get('/bidding/my-bids', handler((req, uid) => myBids(uid)));
router.put('/bidding/requests/:requestId', handler((req, uid) => saveBid(uid, req.params.requestId, req.body)));
router.get('/bidding/offers/:offerId/candidates', handler((req, uid) => listCandidates(uid, req.params.offerId)));
router.post('/bidding/offers/:offerId/accept', handler((req, uid) => acceptBids(uid, req.params.offerId, req.body)));
router.get('/bidding/my-fares', handler((req, uid) => myFares(uid)));
// Keep the original AI preview, but prevent bypassing the driver's price decision.
// This router MUST be mounted before the existing rideRoutes.
router.post('/rides/generate', authenticate, (req, res) => res.status(409).json({error: 'Ride proposals now require the driver to select and accept passenger bids.'}));
export default router;
