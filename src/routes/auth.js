const express = require("express");
const { login } = require("../controller/auth");

const authRouter = express.Router();

// Public login endpoint
authRouter.post("/login", login);

module.exports = authRouter;
