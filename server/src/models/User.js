import mongoose from 'mongoose';

const cartItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1, default: 1 },
  },
  { _id: false }
);

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: 'Home' },
    recipientName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const listItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, min: 1, default: 1 },
    completed: { type: Boolean, default: false },
  },
  { _id: true }
);

const shoppingListSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    items: [listItemSchema],
  },
  { timestamps: true }
);

const savedBasketSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    budget: { type: Number, required: true, min: 1 },
    categories: [{ type: String }],
    preferences: { type: mongoose.Schema.Types.Mixed, default: {} },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
    totalCost: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    phone: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin', 'delivery'], default: 'customer' },
    isActive: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true },
    monthlyBudget: { type: Number, min: 0, default: 1500 },
    addresses: [addressSchema],
    cart: [cartItemSchema],
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    shoppingLists: [shoppingListSchema],
    savedBaskets: [savedBasketSchema],
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
