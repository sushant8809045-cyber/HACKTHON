/**
 * utils/seedData.js
 * Seeds the database with demo vendors and a citizen for local development.
 * Run: node utils/seedData.js
 */

require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const Vendor = require('../models/Vendor');
const User = require('../models/User');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/annadarpan';

const vendors = [
  {
    vendorId: 'VND-001',
    name: 'Ramesh Kumar',
    shopName: 'Ramesh Ration Store',
    phone: '9876543210',
    location: 'Delhi, North Zone',
    coordinates: { lat: 28.7041, lng: 77.1025 },
    stock: { rice: 500, wheat: 400, sugar: 200, kerosene: 100, dal: 150 },
    password: 'vendor123',
    operatingHours: '09:00 - 17:00',
    slots: ['09:00-10:00', '10:00-11:00', '11:00-12:00', '14:00-15:00', '15:00-16:00'],
    rating: 4.2,
    totalRatings: 38,
  },
  {
    vendorId: 'VND-002',
    name: 'Sunita Devi',
    shopName: 'Sunita Fair Price Shop',
    phone: '9123456789',
    location: 'Delhi, South Zone',
    coordinates: { lat: 28.5355, lng: 77.391 },
    stock: { rice: 300, wheat: 600, sugar: 150, kerosene: 80, dal: 200 },
    password: 'vendor123',
    operatingHours: '08:00 - 16:00',
    slots: ['08:00-09:00', '09:00-10:00', '10:00-11:00', '13:00-14:00', '14:00-15:00'],
    rating: 3.8,
    totalRatings: 21,
  },
  {
    vendorId: 'VND-003',
    name: 'Ajay Singh',
    shopName: 'Ajay Public Distribution',
    phone: '9988776655',
    location: 'Delhi, East Zone',
    coordinates: { lat: 28.6519, lng: 77.2315 },
    stock: { rice: 700, wheat: 500, sugar: 300, kerosene: 200, dal: 100 },
    password: 'vendor123',
    operatingHours: '10:00 - 18:00',
    slots: ['10:00-11:00', '11:00-12:00', '12:00-13:00', '15:00-16:00', '16:00-17:00'],
    rating: 4.5,
    totalRatings: 56,
  },
];

const citizens = [
  {
    aadhar: '123456789012',
    name: 'Priya Sharma',
    phone: '9876500001',
    email: process.env.Email || 'parthomaji10@gmail.com',
    familyMembers: ['Rahul Sharma', 'Anita Sharma', 'Vikas Sharma'],
    rationCardNo: 'RC-DL-000001',
    category: 'BPL',
    address: 'House 12, Block A, New Delhi',
  },
];

async function seed() {
  try {
    // Only connect if not already connected
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(MONGO_URI);
      console.log('✅ Connected to MongoDB (Seed tool)');
    }

    // Clear existing
    await Vendor.deleteMany({});
    await User.deleteMany({});
    console.log('🗑️  Cleared existing vendors and users');

    // Hash passwords
    for (const v of vendors) {
      v.password = await bcrypt.hash(v.password, 10);
    }

    await Vendor.insertMany(vendors);
    console.log(`✅ Inserted ${vendors.length} vendors`);

    await User.insertMany(citizens);
    console.log(`✅ Inserted ${citizens.length} citizens`);

    console.log('\n🎉 Seed complete! Default vendor password: vendor123');
    console.log('   Test citizen aadhar: 123456789012');
    console.log('   Test citizen ration card: RC-DL-000001');
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
  } finally {
    // Only disconnect if this file was run directly from terminal
    if (require.main === module) {
      await mongoose.disconnect();
    }
  }
}

// Run if called directly from CLI
if (require.main === module) {
  seed();
}

module.exports = seed;
