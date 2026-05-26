import { Router } from "express";
import { socketManager } from "./webSocketManager";
import { runContentScrape } from "contentscrape";
import { writeContentscrape } from "@database/main";
import z from 'zod';

const router = Router();

const contentscrapeParamsSchema = z.object({
    scanId: z.number(),
    timeout: z.number(),
    verbose: z.boolean(),
    workerCount: z.number()
})

/**
 * 
 * @returns {Router} A route between the backend and the content-scrape module
 */
export function createContentscrapeRoute() {

    router.post("/start-Contentscrape", (req, res) => {
        const {scanId, timeout, verbose, workerCount} = contentscrapeParamsSchema.parse(req.body);
        runContentScrape(scanId, timeout, verbose, workerCount)
        .then(ldpgs => {
            writeContentscrape(scanId,ldpgs)
            socketManager.send('db_update', {update_type: 'content', ldpgs})
            socketManager.send('task_info', {result: 'success', scanId})
        })
        .catch(err => {
            console.error("Content Scrape failed:", err);
            socketManager.send('ERROR', 'Content Scrape failed, check the backend terminal for more info');
            socketManager.send('task_info', {result: 'failure', scanId})
        });

        return res.json({ result: "started", scanId });
    })
    return router;
}