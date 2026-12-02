
const mongoose = require("mongoose");

// ==========================================
// SITE WORKFLOW HISTORY SCHEMA
// ==========================================

const siteWorkflowHistorySchema = new mongoose.Schema(
  {
    // Historical site associated with this action
    site: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Historical_Site",
      required: true,
      index: true
    },

    // Snapshot of site identification
    site_number: {
      type: String,
      default: ""
    },

    province: {
      type: String,
      default: ""
    },

    // Action performed
    action: {
      type: String,
      enum: [
        "created",
        "updated",
        "submitted",
        "review_started",
        "approved",
        "returned",
        "reopened",
        "archived",
        "deleted",
        "media_uploaded",
        "media_updated",
        "media_deleted"
      ],
      required: true
    },

    // User who performed the action
    performed_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: null
    },

    performed_by_role: {
      type: String,
      enum: [
        "registrar",
        "reviewer",
        "administrator",
        "management",
        "system"
      ],
      default: "system"
    },

    // Workflow status transition
    from_status: {
      type: String,
      default: null
    },

    to_status: {
      type: String,
      default: null
    },

    // Explanation for the action
    reason: {
      type: String,
      default: ""
    },

    // Record individual field changes
    changes: [
      {
        field: {
          type: String
        },
        old_value: {
          type: mongoose.Schema.Types.Mixed
        },
        new_value: {
          type: mongoose.Schema.Types.Mixed
        }
      }
    ],

    // Additional action information
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true,
    collection: "site_workflow_histories"
  }
);

// ==========================================
// INDEXES
// ==========================================

siteWorkflowHistorySchema.index({
  site: 1,
  createdAt: -1
});

siteWorkflowHistorySchema.index({
  performed_by: 1,
  createdAt: -1
});

siteWorkflowHistorySchema.index({
  action: 1,
  createdAt: -1
});

// ==========================================
// EXPORT MODEL
// ==========================================

const SiteWorkflowHistory = mongoose.model(
  "SiteWorkflowHistory",
  siteWorkflowHistorySchema
);

module.exports = SiteWorkflowHistory;
