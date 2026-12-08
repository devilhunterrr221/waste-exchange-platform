import mongoose from 'mongoose';
import { cityCenter } from '../constants.js';
import { Courier } from '../models/Courier.js';
import { COURIER_TASK_POPULATE, fleetFor, fleetRow } from '../services/dispatch.js';
import { ApiError } from '../utils/ApiError.js';

export async function list(req, res) {
  res.json({ items: await fleetFor(req.user._id) });
}

export async function create(req, res) {
  const courier = await Courier.create({
    ...req.body,
    ngo: req.user._id,
    base: req.user.location ?? cityCenter(req.user.city),
  });
  res.status(201).json({ courier: fleetRow(courier) });
}

/** Puts a courier on or off duty. A courier on a collection cannot go off duty. */
export async function update(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound('Courier not found');
  const courier = await Courier.findOne({ _id: req.params.id, ngo: req.user._id });
  if (!courier) throw ApiError.notFound('Courier not found');
  if (!req.body.onDuty && courier.activeReservation) {
    throw ApiError.conflict(`${courier.name} is on a collection. Reassign it first.`);
  }
  courier.onDuty = req.body.onDuty;
  await courier.save();
  await courier.populate(COURIER_TASK_POPULATE);
  res.json({ courier: fleetRow(courier, { includeCode: true }) });
}
