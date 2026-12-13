import bcrypt from 'bcryptjs';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { ServiceArea } from '../models/ServiceArea.js';
import { User } from '../models/User.js';
import { Coupon } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { CATEGORIES, SEED_PRODUCTS, SEED_COUPONS } from './seedProducts.js';

export async function seedDatabase({ force = false } = {}) {
  const existingProductCount = await Product.countDocuments();
  let products = [];

  if (force) {
    await Promise.all([
      Product.deleteMany({}),
      Category.deleteMany({}),
      ServiceArea.deleteMany({}),
      Coupon.deleteMany({}),
      Order.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  if (force || existingProductCount === 0) {
    products = await Product.insertMany(
      SEED_PRODUCTS.map((p) => ({
        ...p,
        stockHistory: [
          {
            delta: p.stock,
            previousStock: 0,
            newStock: p.stock,
            reason: 'Initial catalog seed',
            changedBy: 'seed',
          },
        ],
      }))
    );
    console.log(`[seed] Seeded ${products.length} products.`);
  } else {
    products = await Product.find({});
    // Repair any previously seeded 404 image URLs without disturbing existing orders/carts
    const imageFixes = [
      [
        'https://images.unsplash.com/photo-1546470427-e26264be0b11?auto=format&fit=crop&w=700&q=80',
        'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=700&q=80',
      ],
      [
        'https://images.unsplash.com/photo-1585996840318-c120d1743e88?auto=format&fit=crop&w=700&q=80',
        'https://images.unsplash.com/photo-1515543904379-3d757afe72e4?auto=format&fit=crop&w=700&q=80',
      ],
    ];
    for (const [brokenUrl, fixedUrl] of imageFixes) {
      await Promise.all([
        Product.updateMany({ image: brokenUrl }, { $set: { image: fixedUrl } }),
        Category.updateMany({ image: brokenUrl }, { $set: { image: fixedUrl } }),
      ]);
    }
  }

  // Ensure categories collection is persisted in MongoDB
  const categoryCount = await Category.countDocuments();
  if (force || categoryCount === 0) {
    const categoryDocs = CATEGORIES.map((name, idx) => {
      const sample = products.find((p) => p.category === name);
      return {
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        description: `Fresh and pantry-ready ${name.toLowerCase()} from trusted local suppliers.`,
        image: sample?.image || '',
        sortOrder: idx,
        isActive: true,
      };
    });
    await Category.insertMany(categoryDocs);
    console.log(`[seed] Seeded ${categoryDocs.length} categories.`);
  }

  // Ensure serviceable delivery areas exist
  const areaCount = await ServiceArea.countDocuments();
  if (force || areaCount === 0) {
    const defaultAreas = [
      { pincode: '411001', areaName: 'Camp & MG Road', city: 'Pune', estimatedWindow: '25–40 mins' },
      { pincode: '411004', areaName: 'Deccan & Law College Road', city: 'Pune', estimatedWindow: '20–35 mins' },
      { pincode: '411007', areaName: 'Aundh', city: 'Pune', estimatedWindow: '30–45 mins' },
      { pincode: '411014', areaName: 'Viman Nagar', city: 'Pune', estimatedWindow: '30–45 mins' },
      { pincode: '411038', areaName: 'Kothrud', city: 'Pune', estimatedWindow: '25–40 mins' },
      { pincode: '400001', areaName: 'Fort & Colaba', city: 'Mumbai', estimatedWindow: '35–50 mins' },
      { pincode: '560001', areaName: 'MG Road Central', city: 'Bengaluru', estimatedWindow: '30–45 mins' },
      { pincode: '110001', areaName: 'Connaught Place', city: 'New Delhi', estimatedWindow: '30–45 mins' },
    ];
    await ServiceArea.insertMany(defaultAreas);
    console.log(`[seed] Seeded ${defaultAreas.length} serviceable delivery areas.`);
  }

  // Ensure admin user exists
  const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'admin123';
  const existingAdmin = await User.findOne({ $or: [{ username: 'admin' }, { email: 'admin@quickcart.local' }] });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await User.create({
      name: 'Store Manager',
      username: 'admin',
      email: 'admin@quickcart.local',
      phone: '9876543210',
      passwordHash,
      role: 'admin',
    });
    console.log('[seed] Created default admin account (admin / admin123).');
  }

  // Ensure owner admin account exists
  const ownerEmail = 'manav1372.becse24@chitkara.edu.in';
  const existingOwnerAdmin = await User.findOne({ email: ownerEmail });
  if (!existingOwnerAdmin) {
    const ownerHash = await bcrypt.hash('Manav72@', 10);
    await User.create({
      name: 'Manav',
      username: 'manav_admin',
      email: ownerEmail,
      phone: '',
      passwordHash: ownerHash,
      role: 'admin',
      isActive: true,
    });
    console.log(`[seed] Created admin account (${ownerEmail}).`);
  }

  // Ensure delivery partner account exists
  let deliveryPartner = await User.findOne({ email: 'rohan.delivery@quickcart.local' });
  if (!deliveryPartner) {
    const deliveryHash = await bcrypt.hash('delivery123', 10);
    deliveryPartner = await User.create({
      name: 'Rohan Kulkarni',
      email: 'rohan.delivery@quickcart.local',
      phone: '9822334455',
      passwordHash: deliveryHash,
      role: 'delivery',
    });
    console.log('[seed] Created demo delivery partner (rohan.delivery@quickcart.local / delivery123).');
  }

  // Ensure demo customer exists
  let demoCustomer = await User.findOne({ email: 'aarav@quickcart.local' });
  if (!demoCustomer) {
    const customerHash = await bcrypt.hash('customer123', 10);
    const milk = products.find((p) => p.name === 'Milk') || products[0];
    const tomatoes = products.find((p) => p.name === 'Tomatoes') || products[1];
    const bread = products.find((p) => p.name === 'Bread') || products[2];
    const bananas = products.find((p) => p.name === 'Bananas') || products[3];

    demoCustomer = await User.create({
      name: 'Aarav Mehta',
      email: 'aarav@quickcart.local',
      phone: '9820112233',
      passwordHash: customerHash,
      role: 'customer',
      monthlyBudget: 1200,
      addresses: [
        {
          label: 'Home',
          recipientName: 'Aarav Mehta',
          phone: '9820112233',
          street: '402 Gulmohar Residency, 14th Road',
          landmark: 'Near Corner Bookshop',
          city: 'Pune',
          state: 'Maharashtra',
          pincode: '411004',
          isDefault: true,
        },
      ],
      wishlist: [milk?._id, bread?._id].filter(Boolean),
      cart: [milk && { product: milk._id, quantity: 1 }, tomatoes && { product: tomatoes._id, quantity: 2 }].filter(Boolean),
      shoppingLists: [
        {
          name: 'Weekday Morning Essentials',
          items: [
            milk && { product: milk._id, quantity: 2, completed: false },
            bread && { product: bread._id, quantity: 1, completed: false },
            bananas && { product: bananas._id, quantity: 1, completed: true },
            tomatoes && { product: tomatoes._id, quantity: 1, completed: false },
          ].filter(Boolean),
        },
      ],
    });
    console.log('[seed] Created demo customer account (aarav@quickcart.local / customer123).');
  }

  // Ensure coupons exist
  const couponCount = await Coupon.countDocuments();
  if (force || couponCount === 0) {
    await Coupon.insertMany(SEED_COUPONS);
    console.log(`[seed] Seeded ${SEED_COUPONS.length} coupons.`);
  }

  // Ensure initial sample orders exist so analytics & co-occurrence recommendations use real DB orders
  const orderCount = await Order.countDocuments();
  if ((force || orderCount === 0) && products.length >= 6 && demoCustomer) {
    const findProd = (kw) => products.find((p) => p.name === kw || p.name.includes(kw)) || products[0];
    const milk = findProd('Milk');
    const bread = findProd('Bread');
    const eggs = findProd('Eggs');
    const tomatoes = findProd('Tomatoes');
    const onions = findProd('Onions');
    const rice = findProd('Basmati');
    const chai = findProd('Chai');

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    const sampleOrders = [
      {
        orderNumber: 'QC-2026-1001',
        user: demoCustomer._id,
        customerName: demoCustomer.name,
        phone: demoCustomer.phone,
        deliveryAddress: demoCustomer.addresses[0],
        paymentMethod: 'UPI on Delivery (Demo)',
        paymentStatus: 'Demo Paid',
        items: [
          { product: milk._id, name: milk.name, brand: milk.brand, unit: milk.unit, image: milk.image, price: milk.price, mrp: milk.mrp, quantity: 2, lineTotal: milk.price * 2 },
          { product: bread._id, name: bread.name, brand: bread.brand, unit: bread.unit, image: bread.image, price: bread.price, mrp: bread.mrp, quantity: 1, lineTotal: bread.price },
          { product: eggs._id, name: eggs.name, brand: eggs.brand, unit: eggs.unit, image: eggs.image, price: eggs.price, mrp: eggs.mrp, quantity: 1, lineTotal: eggs.price },
        ],
        subtotal: milk.price * 2 + bread.price + eggs.price,
        deliveryFee: 15,
        totalAmount: milk.price * 2 + bread.price + eggs.price + 15,
        status: 'Delivered',
        statusHistory: [
          { status: 'Order Placed', timestamp: new Date(now - 3 * dayMs), note: 'Order submitted by customer' },
          { status: 'Confirmed', timestamp: new Date(now - 3 * dayMs + 600000), note: 'Store confirmed stock' },
          { status: 'Delivered', timestamp: new Date(now - 3 * dayMs + 2400000), note: 'Delivered to doorstep' },
        ],
        createdAt: new Date(now - 3 * dayMs),
      },
      {
        orderNumber: 'QC-2026-1002',
        user: demoCustomer._id,
        customerName: demoCustomer.name,
        phone: demoCustomer.phone,
        deliveryAddress: demoCustomer.addresses[0],
        paymentMethod: 'Cash on Delivery (Demo)',
        paymentStatus: 'Demo Pending',
        items: [
          { product: tomatoes._id, name: tomatoes.name, brand: tomatoes.brand, unit: tomatoes.unit, image: tomatoes.image, price: tomatoes.price, mrp: tomatoes.mrp, quantity: 2, lineTotal: tomatoes.price * 2 },
          { product: onions._id, name: onions.name, brand: onions.brand, unit: onions.unit, image: onions.image, price: onions.price, mrp: onions.mrp, quantity: 1, lineTotal: onions.price },
          { product: rice._id, name: rice.name, brand: rice.brand, unit: rice.unit, image: rice.image, price: rice.price, mrp: rice.mrp, quantity: 2, lineTotal: rice.price * 2 },
          { product: chai._id, name: chai.name, brand: chai.brand, unit: chai.unit, image: chai.image, price: chai.price, mrp: chai.mrp, quantity: 1, lineTotal: chai.price },
        ],
        subtotal: tomatoes.price * 2 + onions.price + rice.price * 2 + chai.price,
        deliveryFee: 0,
        totalAmount: tomatoes.price * 2 + onions.price + rice.price * 2 + chai.price,
        status: 'Preparing',
        statusHistory: [
          { status: 'Order Placed', timestamp: new Date(now - 1 * dayMs), note: 'Order submitted by customer' },
          { status: 'Confirmed', timestamp: new Date(now - 1 * dayMs + 300000), note: 'Store confirmed items' },
          { status: 'Preparing', timestamp: new Date(now - 1 * dayMs + 900000), note: 'Packing items in paper crate' },
        ],
        createdAt: new Date(now - 1 * dayMs),
      },
    ];

    await Order.insertMany(sampleOrders);
    console.log(`[seed] Seeded ${sampleOrders.length} sample orders.`);
  }

  return { productsCount: products.length };
}
