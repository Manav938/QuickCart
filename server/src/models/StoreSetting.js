import mongoose from 'mongoose';

const storeSettingSchema = new mongoose.Schema(
  {
    singletonKey: { type: String, default: 'default', unique: true },
    storeName: { type: String, trim: true, default: 'QuickCart' },
    tagline: { type: String, trim: true, default: 'Shop smarter. Spend better.' },
    supportEmail: { type: String, trim: true, default: 'support@quickcart.local' },
    supportPhone: { type: String, trim: true, default: '9876543210' },
    freeDeliveryThreshold: { type: Number, min: 0, default: 500 },
    flatDeliveryFee: { type: Number, min: 0, default: 15 },
    announcementText: { type: String, trim: true, default: 'Free neighborhood delivery on orders above ₹500.' },
  },
  { timestamps: true }
);

export const StoreSetting = mongoose.model('StoreSetting', storeSettingSchema);

export async function getStoreSettings() {
  let doc = await StoreSetting.findOne({ singletonKey: 'default' }).lean();
  if (!doc) {
    doc = (await StoreSetting.create({ singletonKey: 'default' })).toObject();
  }
  return doc;
}
