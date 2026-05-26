/**********************************************
 * Author: Matěj Pěta
 * Brief: Script that visits predefined advertisements and attempts to extract features that could help in identifying said site
 *********************************************/

import { BrowserManager } from "./BrowserManager";
import { LandingPageDataGroup } from "@bakalarka/types";
import { readAdscrape } from "@database/main";
import { setVerbose } from "@bakalarka/utils/logger";
import { writeContentscrape } from "@database/main";

/**
 * Main entry point for the content scrape application, used to extract salient features from the website
 * @param scanId An ID of the scan, from which advertisements to scrape should be taken
 * @param timeout Default timeout denoting how long should extraction of features take at most
 * @param verbose Prints out navigate information
 * @param workerCount Enables parallelism, to extract features form multiple websites at once, 0 workers means just 1 page at a time.
 * @returns A structure containig the website, where the advertisement was taken and information about the landing page
 */
export async function runContentScrape(
    scanId: number,
    timeout: number = 15000,
    verbose: boolean = true,
    workerCount: number = 3,
): Promise<LandingPageDataGroup[]> {
    try {
        setVerbose(verbose);

        const browserManager = new BrowserManager(timeout);
        const AdscrapeData = readAdscrape(scanId);

        try {
            await browserManager.init();
            browserManager.spawnWorkers(workerCount);
            const landingPageDataFile = await browserManager.processAdMetaFile({
                name: `Scan_${scanId}`,
                data: AdscrapeData,
            });
            if (!landingPageDataFile.data) {
                throw new Error("Could not parse content sucessfuly");
            }
            return landingPageDataFile.data;
        } finally {
            await browserManager.destroy();
        }
    } catch (e) {
        throw new Error(`Failed to parse content for scanID ${scanId}`, {
            cause: e,
        });
    }
}

/**
 * Used to execute the application from the terminal, a scanID parameter is necessary
 */
async function directRun(): Promise<void> {
    if (process.argv[1] === __filename) {
        
        const showHelp = () => {
            console.log(`
Content Scrape Module
---------------------
Usage: npm start -w contentscrape <scanID> [workerCount] [verbose]

Arguments (Strict Order):
  1. scanID       (Number)  Required. The ID of the scan run to scrape.
  2. workerCount  (Number)  Optional. Number of parallel workers (Default: 1).
  3. verbose      (String)  Optional. 'true' (default) or 'false'.
            `);
            process.exit(0);
        };

        if (process.argv.includes('h') || process.argv.includes('help')) showHelp();

        const scanId = Number(process.argv[2]);
        if (!process.argv[2] || isNaN(scanId)) {
            console.error("Error: A valid numeric scanId is required.");
            showHelp();
        }

        let workerCount = 1;
        if (process.argv[3]) {
            workerCount = Number(process.argv[3]);
            if (isNaN(workerCount) || workerCount < 0) {
                console.error(`Error: workerCount '${process.argv[3]}' must be a number greater or equal to 0.`);
                showHelp();
            }
        }

        const verbose = process.argv[4] !== "false";

        try {
            const landingPageDataGroups = await runContentScrape(scanId, 15000, verbose, workerCount);
            writeContentscrape(scanId, landingPageDataGroups);
        } catch (err) {
            console.error("Scrape failed:", err);
            process.exit(1);
        }
    }
}

void directRun();
