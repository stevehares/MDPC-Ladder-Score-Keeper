import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import playersRouter from "./players";
import scoresRouter from "./scores";
import rankingsRouter from "./rankings";
import gamesRouter from "./games";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(playersRouter);
router.use(scoresRouter);
router.use(rankingsRouter);
router.use(gamesRouter);

export default router;
