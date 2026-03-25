import express from "express"
import {MockTruckLocationPredictor, predictLocationParamsSchema} from "../service/TruckLocationPredictor";

const router = express.Router();

const predictorService = new MockTruckLocationPredictor()

/* GET home page. */
router.post('/', async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    try {
        const predictionParams = predictLocationParamsSchema.parse(req.body)

        const predictedLocation = await predictorService.predictLocation(predictionParams)

        res.json(predictedLocation);
    } catch (err) {
        next(err)
    }
});

export default router;
