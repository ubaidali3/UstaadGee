import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const options = { timestamps: true };

const bookingSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    technician: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    request: { type: Schema.Types.ObjectId, ref: 'RepairRequest' },
    bid: { type: Schema.Types.ObjectId, ref: 'Bid' },
    category: String,
    subtype: String,
    legacyCategory: String,
    description: String,
    city: String,
    area: String,
    // Snapshot of the customer's full address at booking time. Only shown to the technician once the booking is accepted.
    serviceAddress: {
      country: String,
      province: String,
      city: String,
      area: String,
      street: String,
      houseNumber: String,
      landmark: String,
      postalCode: String,
    },
    preferredAt: Date,
    price: Number,
    warrantyDays: Number,
    source: { type: String, enum: ['bid', 'direct'], required: true },
    // Record of the service terms each side confirmed for this booking. Null fields = booking pre-dates the legal system.
    serviceTerms: {
      customerAcceptedAt: Date,
      customerVersion: String,
      technicianAcceptedAt: Date,
      technicianVersion: String,
      documentVersions: { type: Schema.Types.Mixed },
    },
    status: {
      type: String,
      enum: [
        'requested',
        'confirmed',
        'declined',
        'in_progress',
        'awaiting_confirmation',
        'completed',
        'cancelled',
      ],
      required: true,
    },
  },
  options
);

bookingSchema.index(
  { request: 1 },
  { unique: true, partialFilterExpression: { request: { $type: 'objectId' } } }
);

export const Booking = model('Booking', bookingSchema);
