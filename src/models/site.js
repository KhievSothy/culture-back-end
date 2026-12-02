
const mongoose = require("mongoose");

// ==========================================
// 1. MEDIA SUB-SCHEMA
// ==========================================

const mediaSchema = new mongoose.Schema(
  {
    // Relative path to the physical file
    path: {
      type: String,
      required: true
    },

    // Original uploaded filename
    original_filename: {
      type: String
    },

    // Display title
    title: {
      type: String,
      default: ""
    },

    // Additional description
    description: {
      type: String,
      default: ""
    },

    // Type of digital media
    media_type: {
      type: String,
      enum: [
        "photo",
        "video",
        "3d_model",
        "3d_scan",
        "audio",
        "map",
        "document",
        "other"
      ],
      required: true
    },

    // Subject or purpose of the media
    category: {
      type: String,
      enum: [
        "site",
        "plan",
        "artifact",
        "satellite",
        "inscription",
        "conservation",
        "excavation",
        "inventory_report",
        "certificate",
        "official_letter",
        "historical_research",
        "other"
      ],
      default: "other"
    },
    access_level: {
        type: String,
        enum: ["public", "restricted"],
        default: "restricted"
    },
    publication_status: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "pending"
    },
    published_at: {
        type: Date,
        default: null
    },
    published_by: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Users",
        default: null
    },
    // MIME type, e.g. image/jpeg, video/mp4
    mime_type: {
      type: String
    },

    // File size in bytes
    file_size: {
      type: Number
    },

    // Optional preview image for video or 3D files
    thumbnail_path: {
      type: String
    },

    // Optional document metadata
    language: {
      type: String
    },

    document_date: {
      type: Date
    },

    // Mark the main photograph of a site
    is_cover: {
      type: Boolean,
      default: false
    },

    order: {
      type: Number,
      default: 0
    },

    uploaded_at: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);


// ==========================================
// 2. HISTORICAL SITE MAIN SCHEMA
// ==========================================

// ==========================================
// WORKFLOW SUB-SCHEMA
// ==========================================

const workflowSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: [
        "draft",
        "submitted",
        "under_review",
        "changes_requested",
        "approved",
        "admin_returned",
        "archived"
      ],
      default: "draft",
      index: true
    },

    submitted_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: null
    },

    submitted_at: {
      type: Date,
      default: null
    },

    reviewed_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: null
    },

    reviewed_at: {
      type: Date,
      default: null
    },

    approved_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: null
    },

    approved_at: {
      type: Date,
      default: null
    },

    returned_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: null
    },

    returned_at: {
      type: Date,
      default: null
    },

    return_reason: {
      type: String,
      default: ""
    },

    reopened_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: null
    },

    reopened_at: {
      type: Date,
      default: null
    },

    assigned_registrar: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: null
    },

    assigned_reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: null
    }
  },
  { _id: false }
);

const historicSiteSchema = new mongoose.Schema({

  // ----------------------------------------
  // A. Main identification
  // ----------------------------------------

  site_number: {
    type: String,
    required: true,
    index: true
  },

  ik_number: {
    type: String
  },

  title_kh: {
    type: String,
    required: true
  },

  title_en: {
    type: String,
    required: true
  },

  // Original Access identification
  Auto_Number: {
    type: Number
  },

  Old_Number: {
    type: String
  },


  // ----------------------------------------
  // B. Administrative location
  // ----------------------------------------

  // Original Access province reference ID
  province: {
    type: String,
    index: true
  },

  province_kh: {
    type: String
  },

  village_kh: {
    type: String
  },

  commune_kh: {
    type: String
  },

  district_kh: {
    type: String
  },

  plan: {
    type: String
  },


  // ----------------------------------------
  // C. Site classification / Reference IDs
  // ----------------------------------------

  Type_of_site: {
    type: String
  },

  Category_of_site: {
    type: String
  },

  Site_Remark: {
    type: String
  },

  Religion: {
    type: String
  },

  Religion_Description: {
    type: String
  },

  site_medium: {
  type: [String],
  default: []
},

  site_medium_Description: {
    type: String
  },

  // Existing frontend display fields
  category_site_kh: {
    type: String
  },

  type_of_site_kh: {
    type: String
  },


  // ----------------------------------------
  // D. Site description
  // ----------------------------------------

  desc_kh: {
    type: String,
    required: true
  },

  desc_en: {
    type: String
  },

  // Description of artefacts associated with the site
  Artifact_Description: {
    type: String
  },

  Period_Style_Description: {
    type: String
  },

  Name_of_Team_work: {
    type: String
  },


  // ----------------------------------------
  // E. Coordinates
  // ----------------------------------------

  coordinate_system: {
    type: String
  },

  utm_x: {
    type: Number
  },

  utm_y: {
    type: Number
  },


  // ----------------------------------------
  // F. Historical period and artistic style
  // ----------------------------------------

  // Original Access reference IDs
  Period_1: {
    type: String
  },

  Period_2: {
    type: String
  },

  Style_1: {
    type: String
  },

  Style_2: {
    type: String
  },

  // Existing frontend display fields
  period: {
    type: String
  },

  style: {
    type: String
  },


  // ----------------------------------------
  // G. Other identification information
  // ----------------------------------------

  code_site: {
    type: String
  },

  // Keep lowercase for existing system compatibility
  code_property: {
    type: String
  },

  Site_code: {
    type: String
  },

  inscription_number: {
    type: String
  },

  // Preserve existing spelling for compatibility
  refernce: {
    type: String
  },


  // ----------------------------------------
  // H. Inspection and registration dates
  // ----------------------------------------

  Check_Date: {
    type: Date
  },

  registered_date: {
    type: Date
  },


  // ----------------------------------------
  // I. Digital media
  // ----------------------------------------

  media: {
    type: [mediaSchema],
    default: []
  },

  // ----------------------------------------
  // J. Record submission and approval workflow
  // ----------------------------------------

  workflow: {
    type: workflowSchema,
    default: () => ({})
  },


  // ----------------------------------------
  // J. Additional inventory information
  // ----------------------------------------

  Measurement: {
    type: Boolean,
    default: false
  },

  Certificate: {
    type: Boolean,
    default: false
  },


  // ----------------------------------------
  // K. System management
  // ----------------------------------------

  is_enable: {
    type: Boolean,
    default: true
  },

  createdDate: {
    type: Date,
    default: Date.now
  }

});


// ==========================================
// 3. EXPORT MODEL
// ==========================================

const HistoricSiteModel = mongoose.model(
  "Historical_Site",
  historicSiteSchema
);

module.exports = HistoricSiteModel;
