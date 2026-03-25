import express from "express"

const router = express.Router();

/* GET home page. */
router.get('/', function (req: express.Request, res: express.Response, next: express.NextFunction) {
    res.json({
        message: "OK",
        timestamp: new Date().toISOString()
    });
});

export default router;
