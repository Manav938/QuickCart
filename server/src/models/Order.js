import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    brand: { type: String, default: '' },
    unit: { type: String, required: true },
    image: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, default: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    customerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    deliveryAddress: {
      label: { type: String, default: 'Home' },
      recipientName: { type: String, default: '' },
      phone: { type: String, default: '' },
      street: { type: String, required: true, trim: true },
      landmark: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      pincode: { type: String, default: '' },
    },
    deliveryInstructions: { type: String, trim: true, default: '' },
    paymentMethod: {
      type: String,
      enum: [
        'UPI (Online)',
        'Card (Online)',
        'Razorpay (Online)',
        'Cash on Delivery',
        'Cash on Delivery (Demo)',
        'UPI on Delivery (Demo)',
        'Card on Delivery (Demo)',
      ],
      default: 'UPI (Online)',
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid', 'Failed', 'Refunded', 'Demo Pending', 'Demo Paid'],
      default: 'Pending',
    },
    paymentDetails: {
      gateway: { type: String, default: 'local' },
      gatewayOrderId: { type: String, default: '' },
      transactionId: { type: String, default: '' },
      signatureVerified: { type: Boolean, default: false },
      paidAt: { type: Date, default: null },
    },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    productDiscount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, trim: true, uppercase: true, default: null },
    couponDiscount: { type: Number, default: 0, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: [
        'Order Placed',
        'Confirmed',
        'Preparing',
        'Ready for Pickup',
        'Picked Up',
        'Out for Delivery',
        'Delivered',
        'Cancelled',
      ],
      default: 'Order Placed',
      index: true,
    },
    assignedDeliveryPartner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    deliveryPartnerName: { type: String, trim: true, default: '' },
    deliveryPartnerPhone: { type: String, trim: true, default: '' },
    deliveryAccepted: { type: Boolean, default: false },
    acceptedAt: { type: Date, default: null },
    pickedUpAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    deliveryPayout: { type: Number, min: 0, default: 30 },
    deliveryPayoutStatus: { type: String, enum: ['Pending', 'Settled'], default: 'Pending' },
    statusHistory: [statusHistorySchema],
    idempotencyKey: { type: String, sparse: true, unique: true },
  },
  { timestamps: true }
);

export const Order = mongoose.model('Order', orderSchema);
