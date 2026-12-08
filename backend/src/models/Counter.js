import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false });

export const Counter = mongoose.model('Counter', counterSchema);

const BATCH_OFFSET = 3400;

/** Next human-friendly batch number (#SP-3401, #SP-3402, ...), allocated atomically. */
export async function nextBatchNo() {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'listing' },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  return BATCH_OFFSET + counter.seq;
}
