import { Router } from "express";
import { authenticate, requireAdmin } from "../../middleware/auth.js";
import {
  getCurrentUserHandler,
  listUsersHandler,
} from "./users.controller.js";

const usersRouter = Router();

usersRouter.get("/me", authenticate, getCurrentUserHandler);
usersRouter.get("/", authenticate, requireAdmin, listUsersHandler);

export { usersRouter };
