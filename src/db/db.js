const mongoose = require("mongoose");

const dbName = process.env.DB_NAME;
const dbContainer = process.env.DB_SERVER;
// MongoDB connection URI
const mongoURI = `mongodb://${dbContainer}:27017/?replicaSet=rs0`;

async function dbConnect() {
  mongoose.connection.on("connected", () => {
    console.log("Connected: ", dbName);
  });
  // Connect to MongoDB
  await mongoose.connect(mongoURI, {
    dbName,
  });
}
module.exports = dbConnect;
