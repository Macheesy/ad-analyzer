/**********************************************
 * Author: Matěj Pěta
 * Brief: Class responsible for the management of the isolated browser
 *********************************************/

import { Browser, BrowserContext, chromium } from "playwright";
import { PageWorker } from "./PageWorker";
import { AdvertisementMetaFile, LandingPageDataFile } from "@bakalarka/types";
import { LandingPageData, LandingPageDataGroup } from "@bakalarka/types";
import { errorLog } from "@bakalarka/utils";

export class BrowserManager {
    browser: Browser | null = null;
    context: BrowserContext | null = null;
    pageWorkers: PageWorker[] = [];
    holdWorker: PageWorker | null = null;
    pageTimeout: number = 0;

    constructor(timeout: number) {
        this.pageTimeout = timeout;
    }

    public async init() {
        try {
            this.browser = await chromium.launch({ headless: false });
            this.context = await this.browser.newContext();
        } catch (e) {
            throw new Error("Couldn't initialize the playwright browser.", {
                cause: e,
            });
        }
    }

    public spawnWorkers(workerCount: number) {
        if (!this.context) {
            throw new Error(
                `Failed to spawn any workers, missing browser context`,
            );
        }
        // Spawn a base worker, holds the browser application, so it doesn't close with a blank page
        this.holdWorker = new PageWorker(
            this.context,
            this.pageTimeout,
        );

        for (let i = 0; i <= workerCount; i++) {
            this.pageWorkers[i] = new PageWorker(
                this.context,
                this.pageTimeout,
            );
        }
    }

    public async processAdMetaFile(
        advertisementMetaFile: AdvertisementMetaFile,
    ): Promise<LandingPageDataFile> {
        const landingPageDataGroups: LandingPageDataGroup[] = [];
        if (!advertisementMetaFile.data || !advertisementMetaFile.name) {
            throw new Error(
                "Received an empty advertisement meta file in process function.",
            );
        }
        if (!this.context) {
            throw new Error(`Context not initialized for content scraper`);
        }
        if (!this.holdWorker) {
            throw new Error(`Idle worker not created`);
        }
        if (this.pageWorkers.length == 0) {
            throw new Error(`No active workers created`);
        }

        await this.holdWorker?.createPage();

        const advertisementMetaGroups = advertisementMetaFile.data;
        const adFileName = advertisementMetaFile.name;

        // Decomposition of the input structures
        for (const advertisementMetaGroup of advertisementMetaGroups) {
            
            const workerCount = this.pageWorkers.length;
            const ads = advertisementMetaGroup.advertisements;
            for (let i = 0; i < ads.length; i += workerCount) {
                const currentWaveAds = ads.slice(i, i + workerCount);

                const wavePromises = currentWaveAds.map((meta, metaIdx) => {
                    const worker = this.pageWorkers[metaIdx];
                    if (worker) {
                        return worker.parsePage(meta).catch((e) => {
                            console.warn(
                                `Failed on ${meta.adUrl}`,
                            );
                            errorLog(e);
                            return null;
                        });
                    } else {
                        return Promise.resolve(null);
                    }
                });
                const results = (await Promise.all(wavePromises)).filter(
                    (lpd): lpd is LandingPageData => lpd !== null,
                );
                landingPageDataGroups.push({
                    website: advertisementMetaGroup.website,
                    pageData: results,
                });
            }
        }

        return { name: adFileName, data: landingPageDataGroups };
    }

    public async destroy() {
        if (this.context) {
            await this.context.close();
        }
        if (this.browser) {
            await this.browser.close();
        }
    }
}
