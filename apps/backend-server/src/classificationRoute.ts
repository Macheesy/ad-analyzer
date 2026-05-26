import { Router } from "express";
import { socketManager } from "./webSocketManager";
import { runClassification } from "classification";
import { writeClassification } from "@database/main";
import z from 'zod';

const router = Router();

const classificationParamsSchema = z.object({
    scanId: z.number(),
    classifier: z.string(),
    verbose: z.boolean()
})

/**
 * 
 * @returns {Router} A route between the backend and the classification module
 */
export function createClassificationRoute() {

    router.post("/start-Classification", (req, res) => {
        const {scanId,classifier,verbose} = classificationParamsSchema.parse(req.body);
        runClassification(scanId,classifier,verbose)
        .then(scoredCats => {
            writeClassification(scanId,scoredCats)
            socketManager.send('db_update', {update_type: 'classification', scoredCats})
            socketManager.send('task_info', {result: 'success', scanId})

        })
        .catch(err => {
        console.error("Classification failed:", err);
        socketManager.send('ERROR', 'Classification failed, check the backend terminal for more info');
        socketManager.send('task_info', {result: 'failure', scanId})

        });

        return res.json({ result: "started", scanId });
    })
    return router;
}