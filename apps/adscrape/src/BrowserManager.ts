/**
 * Author: Matěj Pěta
 * Brief: Browser manager class, utilised for navigating websites and capturing requests and responses on the mobile device
 */

import { NetworkDiscovery } from "./NetworkDiscovery";
import { DOMDiscovery } from "./DOMDiscovery";
import { Browser, BrowserContext, chromium, Page } from "playwright";
import { AdSource, AdDiscoveryApproach } from "./libs/adscrapeTypes";
import logUpdate from "log-update";
import { BasicConsoleVisualizer } from "./logging/BasicConsoleVisualizer";
import { NetworkDiscoverySites, DOMDiscoverySites } from "./libs/configurableParameters";


export class BrowserManager {
    private visualsHelper: BasicConsoleVisualizer = new BasicConsoleVisualizer();
    private browser: Browser | null = null;
    private page: Page | null = null;

    /**
     * Function that initializes playwright browser by connecting over a forwarded port 9222
     */
    public async init(): Promise<void> {
        try {
            await this.connect();
            await this.prepareNewPage();
        } catch (error) {
            throw new Error("Failed to initialize browser manager", {
                cause: error,
            });
        }
    }

    // Navigates browser context
    private async prepareNewPage(): Promise<void> {
        try {
            // Profiles
            if (!this.browser) {
                throw new Error(
                    "Browser was not found while preparing new page",
                );
            }
            const contexts: BrowserContext[] = this.browser.contexts();

            // First profile by default
            
            const defaultContext = contexts[0];

            // Assign new page to the instance variable for later use
            if(!defaultContext){
                throw new Error('Default context is missing');
            }
            this.page = await defaultContext.newPage();

        } catch (error) {
            throw new Error("Failed to create new page", { cause: error });
        }
    }

    /**
     * Connect Playwright to mobile Chrome, returns the browser instance
     */
    private async connect(): Promise<void> {
        try {
            logUpdate("Connecting to mobile Chrome....");
            this.browser = await chromium.connectOverCDP(
                "http://localhost:9222",
            );
            logUpdate("Connecting to mobile Chrome.... ✅");
            logUpdate.done();
        } catch (error) {
            throw new Error("Failed to connect to mobile Chrome", {
                cause: error,
            });
        }
    }

    /**
     * A simple wrapper differentiating the approach to gather advertisements
     * @param {string} website Website that should be browsed
     * @returns {Promise<AdSource[]>} A promise of an array of ad sources
     */
    public async browseWebsite(website: string): Promise<AdSource[]> {
        if (!this.page) {
            throw new Error("Could not access page instance, init first");
        }

        let approach: AdDiscoveryApproach;

        if (DOMDiscoverySites.some((site) => website.includes(site))) {
            approach = new DOMDiscovery();
        } else if (
            NetworkDiscoverySites.some((site) => website.includes(site))
        ) {
            approach = new NetworkDiscovery();
        } else {
            throw new Error(
                `No approach to parse unsupported website: ${website}`,
            );
        }

        return await approach.scan(website, this.page, this.visualsHelper);
    }

    public async close(): Promise<void> {
        if (this.page) {
            await this.page.close();
        }

        if (this.browser) {
            await this.browser.close();
        }
    }
}
