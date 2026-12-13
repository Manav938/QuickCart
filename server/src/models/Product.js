import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 600 },
  },
  { timestamps: true }
);

const stockHistorySchema = new mongoose.Schema(
  {
    delta: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    changedBy: { type: String, default: 'system' },
  },
  { timestamps: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, trim: true, index: true },
    brand: { type: String, required: true, trim: true, default: 'QuickCart Farmstead' },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, min: 0 },
    unit: { type: String, required: true, trim: true },
    unitAmount: { type: Number, min: 0.01 },
    unitMeasure: {
      type: String,
      enum: ['g', 'kg', 'ml', 'l', 'pc', 'pack', 'loaf', 'bunch'],
      default: 'g',
    },
    stock: { type: Number, required: true, min: 0, default: 0 },
    image: { type: String, required: true, trim: true },
    gallery: [{ type: String, trim: true }],
    rating: { type: Number, min: 0, max: 5, default: 4.3 },
    reviewCount: { type: Number, min: 0, default: 0 },
    reviews: [reviewSchema],
    isEssential: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },
    salesCount: { type: Number, default: 0, min: 0 },
    ingredients: { type: String, trim: true },
    nutritionalInfo: { type: String, trim: true },
    storageInstructions: { type: String, trim: true },
    origin: { type: String, trim: true },
    tags: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true, index: true },
    stockHistory: [stockHistorySchema],
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', brand: 'text', category: 'text', description: 'text', tags: 'text' });

productSchema.pre('save', function (next) {
  if (!this.slug && this.name) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
  if (!this.mrp || this.mrp < this.price) {
    this.mrp = this.price;
  }
  next();
});

export const Product = mongoose.model('Product', productSchema);
