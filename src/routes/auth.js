const express = require("express");
const passport = require("passport");
const { login, getMe } = require("../controller/auth");

const authRouter = express.Router();

// Public login endpoint
authRouter.post("/login", login);

// Protected endpoint: get current user's profile
authRouter.get(
  "/me",
  passport.authenticate("jwt", { session: false }),
  getMe
);

module.exports = authRouter;