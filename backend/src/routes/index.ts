import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { usersRouter } from "../modules/users/users.routes.js";

const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
  });
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/users", usersRouter);

export { apiRouter };
