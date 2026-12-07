import React, {useState} from 'react';
import {router} from 'expo-router';
import {api, message} from '../../src/api';
import {useAuth} from '../../src/auth';
import {Page, Card, Heading, Muted, Field, Button, Choices, ErrorText, useLoad, useAction, confirm, DAYS, tripTime, directionLabel} from '../../src/ui';
import {estimate, toHundredths, money, range, rangeLabel, idOf, sharedWindow} from '../../src/fare';

const load = async () => {
  const [v, o, r, b] = await Promise.all([api.get('/vehicles'), api.get('/ride-offers'), api.get('/ride-requests'), api.get('/bidding/my-bids')]);
  return {vehicles: v.data, offers: o.data, requests: r.data, bids: b.data};
};

function FareInputs({distance, setDistance, bid, setBid}) {
  const quote = estimate(distance);
  const bidSen = toHundredths(bid);
  return <>
    <Field label="Estimated trip distance (km)" keyboardType="decimal-pad" value={distance} onChangeText={setDistance} placeholder="5"/>
    {quote ? <><Heading>Suggested fare: {range(quote)}</Heading><Muted>Estimated contribution per passenger, not a mandatory fare.</Muted></> : <Muted>Enter a distance from 0.01 to 1000 km to see the estimate.</Muted>}
    <Field label="Your bid price (RM)" keyboardType="decimal-pad" value={bid} onChangeText={setBid} placeholder="10.00"/>
    <Muted>Enter any non-negative amount with up to two decimal places. You may bid above or below the suggested range.</Muted>
    {quote && bidSen !== null ? <Muted>{rangeLabel({...quote, bidSen})}</Muted> : null}
    <Muted>Distance is entered manually in this prototype. No payment is collected.</Muted>
  </>;
}

export default function Carpool() {
  const {user} = useAuth();
  const q = useLoad(load), a = useAction();
  const [day, setDay] = useState('Monday');
  const [direction, setDirection] = useState('morning');
  const [pickup, setPickup] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [seats, setSeats] = useState('3');
  const [distance, setDistance] = useState('5');
  const [bid, setBid] = useState('');
  const [match, setMatch] = useState(null);
  const [editing, setEditing] = useState(null);
  const [editDistance, setEditDistance] = useState('5');
  const [editBid, setEditBid] = useState('');
  const [shortlist, setShortlist] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const driver = ['driver', 'both'].includes(user?.role);
  const passenger = ['passenger', 'both'].includes(user?.role);
  const vehicles = q.data?.vehicles || [];
  const selectedVehicle = vehicles.find(v => idOf(v._id) === vehicle);
  const trip = {day, direction, pickupLocation: pickup.trim()};
  const query = {day, direction, algorithm: 'genetic'};
  const validFare = (d, b) => estimate(d) !== null && toHundredths(b) !== null;
  const clearShortlist = () => {setShortlist(null); setSelectedIds([]);};
  const refresh = async () => {setMatch(null); clearShortlist(); await q.load();};
  const createOffer = () => a.run(async () => {
    await api.post('/ride-offers', {...trip, vehicleId: vehicle, availableSeats: Number(seats)});
    await refresh();
  });
  const createRequest = () => a.run(async () => {
    // The existing request endpoint is preserved; if step 2 fails, edit its bid below.
    const {data} = await api.post('/ride-requests', trip);
    const requestId = data.request?._id || data._id;
    try {
      if (!requestId) throw new Error('Request ID missing from server response.');
      await api.put(`/bidding/requests/${requestId}`, {distanceKm: distance.trim(), bidRM: bid.trim()});
      setBid('');
    } catch (e) {
      throw new Error(`Request created, but the bid could not be saved. Use My requests to add the bid. ${message(e)}`);
    } finally { await refresh(); }
  });
  const openEdit = (r, b) => {
    setEditing(idOf(r._id));
    setEditDistance(b ? String(b.distanceKm) : '5');
    setEditBid(b ? (b.bidSen / 100).toFixed(2) : '');
  };
  const saveEdit = r => a.run(async () => {
    await api.put(`/bidding/requests/${r._id}`, {distanceKm: editDistance.trim(), bidRM: editBid.trim()});
    setEditing(null);
    await refresh();
  });
  const viewBids = offerId => a.run(async () => {
    clearShortlist();
    const {data} = await api.get(`/bidding/offers/${offerId}/candidates`);
    setShortlist(data);
  });
  const selected = (shortlist?.candidates || []).filter(c => selectedIds.includes(idOf(c.requestId)));
  const window = sharedWindow(shortlist, selected);
  const total = selected.reduce((sum, c) => sum + c.bidSen, 0);
  const accept = () => confirm(`Accept ${selected.length} bid(s), total ${money(total)}`, () => a.run(async () => {
    await api.post(`/bidding/offers/${shortlist.offerId}/accept`, {selections: selected.map(c => ({requestId: idOf(c.requestId), revision: c.revision}))});
    await refresh();
    router.push('/(tabs)/rides');
  }));
  const cancel = (r, path) => confirm('Cancel record', () => a.run(async () => {
    await api.patch(`/${path}/${r._id}/cancel`);
    setEditing(null);
    await refresh();
  }));

  return <Page title="Carpool" subtitle="Find a ride, bid a fare, or choose compatible passengers" onRefresh={refresh} refreshing={q.busy}>
    <ErrorText error={q.error}/>
    <Card>
      <Heading>Travel details</Heading>
      <Choices options={DAYS} value={day} onChange={v => {setDay(v); setMatch(null);}}/>
      <Choices options={[{label: 'To campus', value: 'morning'}, {label: 'From campus', value: 'evening'}]} value={direction} onChange={v => {setDirection(v); setMatch(null);}}/>
      <Field label="Pickup location (public meeting point)" value={pickup} onChangeText={setPickup}/>
      {driver ? <>
        <Heading>Offer a ride</Heading>
        <Choices options={vehicles.map(v => ({label: `${v.brand} ${v.model} · ${v.plateNumber}`, value: idOf(v._id)}))} value={vehicle} onChange={setVehicle}/>
        <Field label="Available passenger seats" keyboardType="number-pad" value={seats} onChangeText={setSeats}/>
        <Button title="Create offer" busy={a.busy} disabled={!selectedVehicle || !pickup.trim() || !Number.isInteger(Number(seats)) || Number(seats) < 1 || Number(seats) > selectedVehicle.passengerCapacity} onPress={createOffer}/>
        <Button title="Manage vehicles in Profile" secondary onPress={() => router.push('/(tabs)/profile')}/>
      </> : null}
      {passenger ? <>
        <Heading>Find a ride and bid</Heading>
        <FareInputs distance={distance} setDistance={setDistance} bid={bid} setBid={setBid}/>
        <Button title="Request ride and submit bid" busy={a.busy} disabled={!pickup.trim() || !validFare(distance, bid)} onPress={createRequest}/>
      </> : null}
    </Card>
    <Card>
      <Heading>AI schedule matching (preview)</Heading>
      <Muted>The Genetic Algorithm checks schedules and seat capacity. Its original matching metrics are advisory and do not consider bid prices. Final proposals require the driver to choose compatible submitted bids below.</Muted>
      <Button title="Find compatible carpool" busy={a.busy} onPress={() => a.run(async () => {setMatch(null); const {data} = await api.post('/ai/match', query); setMatch(data.result);})}/>
      {match ? <>
        <Muted>Matching rate: {match.metrics.matchingRate}% · {match.metrics.matchedCount} passengers</Muted>
        {match.myMatches.length ? match.myMatches.map((r, i) => <Muted key={i}>{r.day} · {tripTime(r)} · {r.matchedPassengers} passenger(s)</Muted>) : <Muted>No personal match found.</Muted>}
        <Muted>Drivers: open your ride offer below to review bids. Passengers: wait for a driver to accept, then confirm in My rides.</Muted>
      </> : null}
    </Card>
    {driver ? <>
      <Heading>My offers</Heading>
      {(q.data?.offers || []).length === 0 ? <Muted>No ride offers yet.</Muted> : null}
      {(q.data?.offers || []).map(r => <Card key={idOf(r._id)}>
        <Heading>{r.day} · {directionLabel(r.direction)}</Heading>
        <Muted>{tripTime(r)} · {r.status} · {r.availableSeats} available seat(s)</Muted>
        <Muted>{r.pickupLocation}</Muted>
        {r.status === 'open' ? <>
          <Button title="View compatible passenger bids" busy={a.busy} onPress={() => viewBids(r._id)}/>
          <Button title="Cancel offer" danger disabled={a.busy} onPress={() => cancel(r, 'ride-offers')}/>
        </> : null}
        {shortlist && idOf(shortlist.offerId) === idOf(r._id) ? <>
          <Heading>Passenger bids ({shortlist.candidates.length})</Heading>
          <Muted>Choose any compatible passengers up to {shortlist.availableSeats} seats. Bids are sorted by schedule fit, not price.</Muted>
          <Button title="Refresh bids" secondary disabled={a.busy} onPress={() => viewBids(r._id)}/>
          {shortlist.candidates.length === 0 ? <Muted>No compatible passenger bids yet. Check the day, direction and residential area.</Muted> : null}
          {shortlist.candidates.map(c => {
            const cid = idOf(c.requestId), checked = selectedIds.includes(cid);
            return <Card key={cid}>
              <Heading>{c.passengerName} · {money(c.bidSen)}</Heading>
              <Muted>{c.distanceKm} km · Suggested {range(c)}</Muted>
              <Muted>{rangeLabel(c)}</Muted>
              <Muted>Pickup: {c.pickupLocation}</Muted>
              <Muted>Shared window: {c.sharedEarliestTime}–{c.sharedLatestTime}</Muted>
              <Muted>Pair's extra waiting: {c.additionalWaitingMinutes} min</Muted>
              <Button title={checked ? 'Remove selection' : 'Select this bid'} secondary={checked} disabled={a.busy || (!checked && selected.length >= shortlist.availableSeats)} onPress={() => setSelectedIds(old => checked ? old.filter(x => x !== cid) : [...old, cid])}/>
            </Card>;
          })}
          {selected.length ? <>
            <Heading>{selected.length}/{shortlist.availableSeats} seats · {money(total)} total</Heading>
            {window ? <Muted>Common {shortlist.direction === 'morning' ? 'arrival' : 'departure'} time: {window.selectedTime}</Muted> : <ErrorText error="These passengers have no common travel window. Change your selection."/>}
          </> : null}
          <Button title="Accept selected bids and create ride" busy={a.busy} disabled={!selected.length || !window} onPress={accept}/>
          <Muted>Driver acceptance is recorded immediately. Passengers still need to confirm in My rides. The offer closes when a group is created.</Muted>
        </> : null}
      </Card>)}
    </> : null}
    {passenger ? <>
      <Heading>My requests</Heading>
      {(q.data?.requests || []).length === 0 ? <Muted>No ride requests yet.</Muted> : null}
      {(q.data?.requests || []).map(r => {
        const b = (q.data?.bids || []).find(x => idOf(x.requestId) === idOf(r._id));
        return <Card key={idOf(r._id)}>
          <Heading>{r.day} · {directionLabel(r.direction)}</Heading>
          <Muted>{tripTime(r)} · {r.status}</Muted>
          <Muted>{r.pickupLocation}</Muted>
          {b ? <><Heading>Your bid: {money(b.bidSen)}</Heading><Muted>{b.distanceKm} km · Suggested {range(b)} · {rangeLabel(b)}</Muted></> : <Muted>No price bid submitted yet.</Muted>}
          {r.status === 'open' ? <>
            {editing === idOf(r._id) ? <>
              <FareInputs distance={editDistance} setDistance={setEditDistance} bid={editBid} setBid={setEditBid}/>
              <Button title="Save bid" busy={a.busy} disabled={!validFare(editDistance, editBid)} onPress={() => saveEdit(r)}/>
              <Button title="Cancel editing" secondary onPress={() => setEditing(null)}/>
            </> : <Button title={b ? 'Edit bid' : 'Add bid'} secondary disabled={a.busy} onPress={() => openEdit(r, b)}/>}
            <Button title="Cancel request" danger disabled={a.busy} onPress={() => cancel(r, 'ride-requests')}/>
          </> : null}
        </Card>;
      })}
    </> : null}
  </Page>;
}
