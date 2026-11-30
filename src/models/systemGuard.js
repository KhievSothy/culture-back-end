const mongoose = require("mongoose");

const systemGuardSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    version: {
      type: Number,
      default: 0,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
    collection: "system_guards",
  }
);

const SystemGuard = mongoose.model(
  "SystemGuard",
  systemGuardSchema
);

module.exports = SystemGuard;