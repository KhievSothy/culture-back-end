process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
  // Optionally, log it to a file or monitoring system
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception:", err);
  process.exit(1); // Exit the process after logging the error
});

require("dotenv").config();

const express = require("express");
const bodyParser = require("body-parser");
const passport = require("passport");
const rateLimit = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const {
  handleError,
  catchMiddleware,
  catchInterceptor,
  invalidateInterceptor,
} = require("./src/middlewares/index.js");
const dbConnect = require("./src/db/db.js");
const userRouter = require("./src/routes/user.js");
const provinceRouter = require("./src/routes/province.js");
const referenceDataRouter = require("./src/routes/referenceData.js");
const locationRouter = require("./src/routes/location.js");
const organizationUnitRouter = require("./src/routes/organizationUnit.js");
const siteRouter = require("./src/routes/site.js");
const artRouter = require("./src/routes/artifact.js");
const lostRouter = require("./src/routes/lost_artifact.js");
const authRouter = require("./src/routes/auth.js");
const jwtStrategy = require("./src/common/strategy/jwt.js");
const redisClient = require("./src/redis/index.js");
const fileRouter = require("./src/routes/file.js");
const setupSwagger = require("./swagger/index.js");
const cors = require("cors");
const app = express();

// dbConnect().catch((err) => {
//   console.log(err);
// });
// redisClient.connect();
passport.use(jwtStrategy);

// app.use(bodyParser.urlencoded())
app.use(bodyParser.json());

//cors config before route
const allowedOrigins = [
  "http://localhost",
  "http://localhost:8080",
  "http://localhost:8085",
  "https://cambodiaculturalheritage.netlify.app",
  "http://localhost:3000",
  "https://api.cchc.dev",
  "http://api.cchc.dev"
  
];
const corsOptions = {
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true); // Allow the origin
    } else {
      callback(new Error("Not allowed by CORS"), false); // Reject the origin
    }
  },
  methods: "GET,POST,PUT,DELETE,PATCH,OPTIONS",
  allowedHeaders: "Content-Type,Authorization",
};
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use("/auth", authRouter);
app.use("/files", passport.authenticate("jwt", { session: false }), fileRouter);
app.use(catchInterceptor(30 * 60));
app.use(invalidateInterceptor);
app.use("/users", passport.authenticate("jwt", { session: false }), userRouter);
app.use("/provinces", passport.authenticate("jwt", { session: false }), provinceRouter);
app.use("/reference-data", passport.authenticate("jwt", { session: false }), referenceDataRouter);
app.use("/locations", passport.authenticate("jwt", { session: false }), locationRouter);
app.use("/organization-units", passport.authenticate("jwt", { session: false }), organizationUnitRouter);
app.use("/artifacts", passport.authenticate("jwt", { session: false }), artRouter);
app.use("/sites", siteRouter);
app.use("/lost_artifacts", lostRouter);
app.use("/uploads", express.static("uploads"));
app.use(handleError);

setupSwagger(app);

// app.listen(process.env.PORT, function () {
//   console.log(`Server is running on port ${process.env.PORT}`);
// });

async function startServer() {
  try {
    await dbConnect();

    if (!redisClient.isOpen) {
      await redisClient.connect();
    }

    if (!redisClient.isReady) {
      throw new Error("Redis is not ready");
    }

    app.listen(process.env.PORT, () => {
      console.log(`Server is running on port ${process.env.PORT}`);
    });
  } catch (error) {
    console.error("Application startup failed:", error);
    process.exit(1);
  }
}
startServer();