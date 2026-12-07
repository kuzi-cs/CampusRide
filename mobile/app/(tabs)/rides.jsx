import React, {useState} from 'react';
import {api} from '../../src/api';
import {useAuth} from '../../src/auth';
import {Page, Card, Heading, Muted, Button, ErrorText, useLoad, useAction, confirm, tripTime, directionLabel} from '../../src/ui';
import {money, range, idOf} from '../../src/fare';

const load = async () => {
  const [r, b, f] = await Promise.all([api.get('/rides'), api.get('/bookings'), api.get('/bidding/my-fares')]);
  return {rides: r.data, bookings: b.data, fares: f.data};
};
export default function Rides() {
  const {user} = useAuth();
  const q = useLoad(load), a = useAction();
  const [detail, setDetail] = useState(null);
  const show = async id => {const {data} = await api.get(`/rides/${id}`); setDetail(data);};
  const act = (id, action) => a.run(async () => {
    await api.post(`/rides/${id}/${action}`);
    await q.load();
    await show(id);
  });
  return <Page title="My rides" subtitle="Accepted fares, proposals and ride history" onRefresh={() => {setDetail(null); q.load();}} refreshing={q.busy}>
    <ErrorText error={q.error}/>
    {(q.data?.rides || []).length === 0 ? <Muted>No rides yet.</Muted> : null}
    {(q.data?.rides || []).map(r => {
      const rideId = idOf(r._id);
      const booking = q.data.bookings.find(b => idOf(b.rideId) === rideId);
      const fares = q.data.fares.find(f => idOf(f.rideId) === rideId)?.fares || [];
      const driver = booking?.role === 'driver' || idOf(r.driverId) === idOf(user?.id);
      return <Card key={rideId}>
        <Heading>{r.day} · {directionLabel(r.direction)}</Heading>
        <Muted>{tripTime(r)} · {r.residentialArea}</Muted>
        <Heading>{r.status}</Heading>
        <Muted>Your response: {booking?.status || 'Unknown'}</Muted>
        {fares.length ? <>
          <Heading>{driver ? 'Accepted passenger bids' : 'Your accepted bid'}</Heading>
          {fares.map(f => <React.Fragment key={idOf(f.requestId)}><Muted>{driver ? `${f.passengerName}: ` : ''}{money(f.bidSen)} · {f.distanceKm} km</Muted><Muted>Suggested {range(f)}</Muted></React.Fragment>)}
          {driver ? <Heading>Total: {money(fares.reduce((sum, f) => sum + f.bidSen, 0))}</Heading> : null}
          <Muted>Price recorded for this proposal; no payment is processed.</Muted>
        </> : <Muted>No negotiated fare recorded (older ride).</Muted>}
        <Button title="View participants" secondary busy={a.busy} onPress={() => a.run(() => show(rideId))}/>
        {idOf(detail?.ride?._id) === rideId ? detail.bookings.map(b => <Muted key={b._id || b.userId?._id}>{b.userId?.name || 'Student'} · {b.role} · {b.status}</Muted>) : null}
        {r.status === 'proposed' && booking?.status === 'pending' ? <>
          <Button title="Accept" busy={a.busy} onPress={() => act(rideId, 'accept')}/>
          <Button title="Reject" danger disabled={a.busy} onPress={() => confirm('Reject proposal', () => act(rideId, 'reject'))}/>
        </> : null}
        {['proposed', 'confirmed'].includes(r.status) ? <Button title="Cancel ride" danger disabled={a.busy} onPress={() => confirm('Cancel entire ride', () => act(rideId, 'cancel'))}/> : null}
        {r.status === 'confirmed' && driver ? <Button title="Complete ride" busy={a.busy} onPress={() => confirm('Mark ride completed', () => act(rideId, 'complete'))}/> : null}
      </Card>;
    })}
  </Page>;
}
