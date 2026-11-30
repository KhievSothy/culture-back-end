
const express = require("express");
const userRouter = express.Router();

const {
  createUser,
  getUsers,
  getUserById,
  updateUserById,
  updateUserStatus,
} = require("../controller/user");

const { requireRole } = require("../middlewares");

// All user-management endpoints require the Administrator role.
// JWT authentication is already applied globally in index.js.
userRouter.use(requireRole("administrator"));

// Create a new account
userRouter.post("/", createUser);

// List and search accounts
userRouter.get("/", getUsers);

// View an account
userRouter.get("/:id", getUserById);

// Update account details, role and province assignment
userRouter.patch("/:id", updateUserById);

// Activate or deactivate an account
userRouter.patch("/:id/status", updateUserStatus);

module.exports = userRouter;
