
const mongoose = require("mongoose");

const locationSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      trim: true,
    },

    level: {
      type: String,
      required: true,
      enum: ["district", "commune", "village"],
      trim: true,
    },

    name_kh: {
      type: String,
      required: true,
      trim: true,
    },

    name_en: {
      type: String,
      default: "",
      trim: true,
    },

    parent_code: {
      type: String,
      required: true,
      trim: true,
    },

    is_active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Each administrative location code must be unique.
locationSchema.index(
  { code: 1 },
  { unique: true }
);

// Efficient hierarchical location queries.
locationSchema.index(
  { level: 1, parent_code: 1, is_active: 1 }
);

const LocationModel = mongoose.model(
  "Location",
  locationSchema
);

module.exports = LocationModel;
