// Seeds an OPEN session (closes in 8h) in the demo DB so the UI can be tried after 10:30.
import mongoose from 'mongoose';
const db = process.env.MONGODB_DB!;
if (!db.startsWith('lunch_')) throw new Error('use a lunch_* database');
await mongoose.connect(process.env.MONGODB_URI!, { dbName: db });
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());
await mongoose.connection.collection('votingsessions').updateOne({ date },
  { $set: { openingTime: new Date(Date.now() - 3600e3), closingTime: new Date(Date.now() + 8 * 3600e3), timezone: 'Asia/Colombo', status: 'open' } }, { upsert: true });
await mongoose.disconnect(); console.log('seeded', db, date);
