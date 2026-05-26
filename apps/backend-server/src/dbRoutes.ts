import { readAdscrape, readContentscrape, readScans, readClassification } from "@database/main";
import { Router } from "express";
import z from "zod";

const router = Router();

/**
 * Routes between the database and the backend
 * @returns {Router} routes for the database
 */
export function createDbRoutes() {

    router.get("/scans", (_,res) =>{
        res.json(readScans());
    });
    router.post("/get-adscrape", (req,res) => {
        const {scanId} = z.object({scanId: z.number()}).parse(req.body);
        res.json(readAdscrape(scanId));
    });
    router.post("/get-contentscrape", (req,res) =>{
        const {scanId} = z.object({scanId: z.number()}).parse(req.body);
        res.json(readContentscrape(scanId));
    });
    router.post("/get-classification", (req,res) =>{
        const {scanId} = z.object({scanId: z.number()}).parse(req.body);
        res.json(readClassification(scanId));
    });

    return router;
}