/**
 * Author: Matěj Pěta
 * Brief: One of the two approaches to advertisement discovery
 * This approach intercepts outgoing requests, which are later provided to parsers of their respective websites. 
 * Used for Novinky.cz and MSN.com
 */

import { AdDiscoveryApproach, AdSource } from "./libs/adscrapeTypes";
import { Page, Request, Response } from "playwright";
import { navigateToPage, scroll } from "./libs/adscrapeUtils";
import { BasicConsoleVisualizer } from "./logging/BasicConsoleVisualizer";
import { timedPromise } from "@bakalarka/utils";
import logUpdate from "log-update";
import { PREMIUM_AD_TIMEOUT, REQUEST_BODY_TIMEOUT } from "./libs/configurableParameters";

const endlessSites = [`msn.com`];

export class NetworkDiscovery implements AdDiscoveryApproach {

    private pendingTasks: Set<Promise<void>> = new Set();
    discoveredAds: AdSource[] = [];

    // Browses through a website while collecting requests
    public async scan(
        website: string,
        page: Page,
        visualsHelper: BasicConsoleVisualizer,
    ): Promise<AdSource[]> {
        try {
            const visuals = new BasicConsoleVisualizer();

            this.registerRequestListener(page);
            console.log("Request listener attached.");
            await navigateToPage(website, page);

            if (website.includes("msn.com")) {
                await this.premiumAdWait(page);
            }

            if (endlessSites.some((site) => website.includes(site))) {
                await scroll(page, true, visuals.updateScroll, visualsHelper);
            } else {
                await scroll(page, false, visuals.updateScroll, visualsHelper);
            }

            logUpdate("Removing request listener.... ");
            await page.removeAllListeners("request", { behavior: "wait" });
            logUpdate("Removing request listener.... ✅");
            logUpdate.done();

            await this.waitForRequests();

            console.log(
                "%d requests have received responses for website:",
                this.discoveredAds.length,
                website,
            );
        } catch (error) {
            throw new Error("Failed to browse website " + website, {
                cause: error,
            });
        }

        return this.discoveredAds;
    }

    private async premiumAdWait(page: Page) {
        logUpdate(`Waiting for premium ad....`);
        try {
            await page.waitForResponse(`https://ib.msn.com/ut/v3`, {
                timeout: PREMIUM_AD_TIMEOUT,
            });
            logUpdate(`Premium ad loaded.`);
        } catch {
            logUpdate(`Premium ad took to long, skipping.`);
        }
        logUpdate.done();
    }

    // Registers a listener for http requests, to capture all requests
    private registerRequestListener(page: Page) {
        if (!page) {
            throw new Error("Could not find a page to register a listener on");
        }
        page.on("request", (req) => {
            // Defining task as a promise, to ensure all requests are processed before exiting by using Promise.all later
            const task: Promise<void> = this.handleRequest(req, page).finally(
                () => this.pendingTasks.delete(task),
            );
            this.pendingTasks.add(task);
        });
    }

    // Handles a single request, captures the response and stores it in the pageRequests array
    private async handleRequest(req: Request, page: Page): Promise<void> {
        try {
            const response: Response | null = await timedPromise(
                req.response(),
                REQUEST_BODY_TIMEOUT,
            );
            if (!response || response.status() !== 200) {
                return;
            }
            const requestUrl = req.url();
            await this.storeRequest(requestUrl, response, page);
        } catch (error) {
            console.warn(
                "Failed to process request:",
                req.url(),
                "Error:",
                error,
            );
        }
    }

    // Waits for all pending requests
    private async waitForRequests(): Promise<void> {
        logUpdate(`Waiting for pending requests...`);
        await timedPromise(
            Promise.allSettled(Array.from(this.pendingTasks)),
            10000,
        );

        const remaining = this.pendingTasks.size;
        logUpdate(
            `Waiting for pending requests...✅ Timing out remaining ${remaining} requests.`,
        );
        logUpdate.done();
        this.pendingTasks.clear();
    }

    // Stores requests which have a valid content type into pageRequests array
    private async storeRequest(
        requestUrl: string,
        response: Response,
        page: Page,
    ): Promise<void> {
        try {
            // Only these content types are relevant for advertisements
            const responseContentType: string | null =
                await response.headerValue("Content-Type");
            if (
                !responseContentType ||
                !(
                    responseContentType.includes("application/json") ||
                    responseContentType.includes("text/plain") ||
                    responseContentType.includes("text/html") ||
                    responseContentType.includes("application/javascript")
                )
            ) {
                return;
            }

            let responseBody: Buffer;
            try {
                responseBody =
                    (await timedPromise(response.body(), REQUEST_BODY_TIMEOUT)) ??
                    Buffer.from("");
            } catch {
                responseBody = Buffer.from("");
            }

            if (!page) {
                throw new Error(
                    "Could not refer to the page object while storing a request",
                );
            }

            this.discoveredAds.push({
                infoType: "request",
                website: page.url(),
                requestUrl,
                responseContentType,
                responseBody,
            });
        } catch (error) {
            throw new Error("Couldn't store request", { cause: error });
        }
    }
}
