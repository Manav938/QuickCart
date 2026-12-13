import mongoose from 'mongoose';

const serviceAreaSchema = new mongoose.Schema(
  {
    pincode: { type: String, required: true, unique: true, trim: true },
    areaName: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    estimatedWindow: { type: String, trim: true, default: '30–45 mins' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const ServiceArea = mongoose.model('ServiceArea', serviceAreaSchema);
