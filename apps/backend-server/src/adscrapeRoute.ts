import { runAdscrape } from "adscrape";
import { Router } from "express";
import { socketManager } from "./webSocketManager";
import { writeAdscrape } from "@database/main";
import { errorLog } from "@bakalarka/utils";

const router = Router();

/**
 * 
 * @returns {Router} A route between the backend and the advertisement discovery module
 */
export function createAdscrapeRoute() {

    router.post("/start-Adscrape", (_, res) => {
        runAdscrape()
        .then(data => {
            socketManager.send('db_update', {update_type: 'adscrape',data})
            writeAdscrape(data.runMetadata,data.runData);
        })
        .catch(err => {
        errorLog(err);
        socketManager.send('ERROR', 'Advertisement discovery failed, check the backend terminal for more info');
        });

        return res.json({ result: "SCRAPE_STARTED" });
    })

    return router;
}