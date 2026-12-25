import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI is missing from environment variables");
}

const globalForMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

const client = new MongoClient(uri);

const clientPromise = globalForMongo.mongoClientPromise ?? client.connect();

// Cache on globalThis in every environment: on serverless hosts each route
// bundle can evaluate this module independently, so without a global cache
// separate bundles open separate MongoClient pools and exhaust Atlas limits.
if (!globalForMongo.mongoClientPromise) {
  globalForMongo.mongoClientPromise = clientPromise;
}

export default clientPromise;
