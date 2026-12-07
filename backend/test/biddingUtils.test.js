import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteFare, parseBid, rangeStatus, travelWindow, commonWindow} from '../src/utils/biddingUtils.js';

test('5 km returns exactly RM8–RM12', () => {
  assert.deepEqual(quoteFare('5'), {distanceKm:5, suggestedMinSen:800, suggestedMaxSen:1200});
});
test('distance scales the suggested range', () => {
  assert.deepEqual(quoteFare(10), {distanceKm:10, suggestedMinSen:1300, suggestedMaxSen:1900});
});
test('below-range bid is valid', () => {
  const bid = parseBid('6'); assert.equal(bid,600); assert.equal(rangeStatus(bid,800,1200),'below');
});
test('above-range bid is valid', () => {
  const bid = parseBid('15'); assert.equal(bid,1500); assert.equal(rangeStatus(bid,800,1200),'above');
});
test('within-range and boundary bids are valid', () => {
  for (const input of ['8','10','12']) assert.equal(rangeStatus(parseBid(input),800,1200),'within');
});
test('RM0 is allowed', () => assert.equal(parseBid('0'),0));
test('decimal prices retain exact sen', () => assert.equal(parseBid('10.99'),1099));
test('invalid prices are rejected', () => {
  for (const x of ['-1','',null,NaN,Infinity,'1.005','text','900719925474099100']) assert.throws(() => parseBid(x));
});
test('invalid distances are rejected', () => {
  for (const x of [0,-1,'abc','0.001',1001,null]) assert.throws(() => quoteFare(x));
});
const driver = [{startTime:'09:00',endTime:'11:00'},{startTime:'14:00',endTime:'16:00'}];
const passenger = [{startTime:'09:15',endTime:'11:15'},{startTime:'14:15',endTime:'16:15'}];
test('morning windows use first class and arrival buffer', () => {
  assert.deepEqual(travelWindow(driver,{},'morning'),{earliestTime:'08:15',latestTime:'08:45'});
});
test('evening window uses last class', () => {
  assert.deepEqual(travelWindow(driver,{},'evening'),{earliestTime:'16:00',latestTime:'16:30'});
});
test('morning selects latest common arrival', () => {
  assert.deepEqual(commonWindow([travelWindow(driver,{},'morning'),travelWindow(passenger,{},'morning')],'morning'),{earliestTime:'08:30',latestTime:'08:45',selectedTime:'08:45',additionalWaitingMinutes:15});
});
test('evening selects earliest common departure', () => {
  assert.deepEqual(commonWindow([travelWindow(driver,{},'evening'),travelWindow(passenger,{},'evening')],'evening'),{earliestTime:'16:15',latestTime:'16:30',selectedTime:'16:15',additionalWaitingMinutes:15});
});
test('individually compatible passengers may be incompatible as a group', () => {
  const driver = {earliestTime:'08:00',latestTime:'09:00'};
  const a = {earliestTime:'08:00',latestTime:'08:20'};
  const b = {earliestTime:'08:40',latestTime:'09:00'};
  assert.ok(commonWindow([driver,a],'morning')); assert.ok(commonWindow([driver,b],'morning'));
  assert.equal(commonWindow([driver,a,b],'morning'),null);
});
test('a single shared minute is a valid intersection', () => {
  const w = commonWindow([{earliestTime:'08:00',latestTime:'08:30'},{earliestTime:'08:30',latestTime:'09:00'}],'morning');
  assert.equal(w.selectedTime,'08:30');
});
test('no classes or disabled direction means no availability', () => {
  assert.equal(travelWindow([],{},'morning'),null);
  assert.equal(travelWindow(driver,{morningRide:false},'morning'),null);
});
test('zero wait remains valid', () => {
  assert.deepEqual(travelWindow(driver,{maxWaitingTime:0,arrivalBuffer:0},'morning'),{earliestTime:'09:00',latestTime:'09:00'});
});
