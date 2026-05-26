/**
 * Author: Matěj Pěta
 * Brief: This application resolves the tracking URLs into the effective landing page URLs, this is done primarily due to the tracking urls
 * heightened expiry compared to the landing page itself
 */

import { normalizeUrl } from "@bakalarka/utils";
import { AdvertisementMeta, AdvertisementMetaGroup } from "@bakalarka/types";
import { IframeData } from "./libs/adscrapeTypes";
import { chromium, Browser, Page, BrowserContext } from "playwright";
import { PAGE_NAVIGATION_TIMEOUT, URL_CHANGE_TIMEOUT } from "./libs/configurableParameters";

export class URLResolver {
    analysisBrowser: Browser | null = null;
    context: BrowserContext | null = null;
    page: Page | null = null;

    public async resolveDiscoveredAds(
        trackRequestAdvertisementMetaGroups: AdvertisementMetaGroup[],
        trackIframeURLs: IframeData[],
    ): Promise<{
        adGroups: AdvertisementMetaGroup[];
        iframeData: IframeData[];
    }> {
        try {
            await this.init();
            const RequestAdvertisementMetaGroups =
                await this.resolveRequestGroups(
                    trackRequestAdvertisementMetaGroups,
                );
            const iframeURLs = await this.resolveIframeGroup(trackIframeURLs);
            return {
                adGroups: RequestAdvertisementMetaGroups,
                iframeData: iframeURLs,
            };
        } catch (e) {
            throw new Error("Could not resolve track URLs sucessfuly", {
                cause: e,
            });
        } finally {
            await this.close();
        }
    }

    private async init() {
        try {
            this.analysisBrowser = await chromium.launch({ headless: false });
            this.context = await this.analysisBrowser.newContext();
            this.page = await this.context.newPage();
        } catch (e) {
            throw new Error(
                "Could not launch the analysis browser and create a new page",
                { cause: e },
            );
        }
    }

    private async close() {
        console.log("Closing analysis browser");
        if (this.analysisBrowser) {
            await this.analysisBrowser.close();
        }
    }

    /**
     * Changes the urls in advertisements groups so that it contains the post-redirect addresses
     * @param {AdvertisementMetaGroup[]} trackRequestAdvertisementMetaGroups An array of advertisement groups
     * @returns {Promise<AdvertisementMetaGroup[]>} URL-Resolved array of adverisement groups
     */
    private async resolveRequestGroups(
        trackRequestAdvertisementMetaGroups: AdvertisementMetaGroup[],
    ): Promise<AdvertisementMetaGroup[]> {
        const resolvedGroups: AdvertisementMetaGroup[] = [];

        for (const group of trackRequestAdvertisementMetaGroups) {
            const resolvedAds: AdvertisementMeta[] = [];

            for (const ad of group.advertisements) {
                if (!ad.adUrl) continue;

                const resolvedURL = await this.resolveTrackURL(ad.adUrl);
                if (resolvedURL) {
                    resolvedAds.push({
                        ...ad,
                        adUrl: resolvedURL,
                    });
                }
            }

            resolvedGroups.push({
                ...group,
                advertisements: resolvedAds,
            });
        }
        return resolvedGroups;
    }

    /**
     * Changes the URLs in an iframeData group so that it contains the post-redirect addresses
     * @param {IframeData[]} trackIframeURLs An array of iframeData
     * @returns {IframeData[]} URL-Resolved array of iframeData
     */
    private async resolveIframeGroup(
        trackIframeURLs: IframeData[],
    ): Promise<IframeData[]> {
        const resolvedIframeUrls: IframeData[] = [];

        for (const iframeURL of trackIframeURLs) {
            if (!iframeURL.trackUrl) continue;

            try {
                const resolvedURL = await this.resolveTrackURL(
                    iframeURL.trackUrl,
                );

                if (resolvedURL) {
                    resolvedIframeUrls.push({
                        ...iframeURL,
                        trackUrl: resolvedURL,
                    });
                }
            } catch (e) {
                console.error(`Failed to resolve: ${iframeURL.trackUrl}`, e);
            }
        }

        return resolvedIframeUrls;
    }

    /**
     * Function that will create a new browser context, open a tracking link and extract the landing page
     * @param {string} trackURL URL of the website to "click" onto
     * @returns {Promise<string>} a promise of a string which will either be the final url or the original url if the redirect doesnt go through
     */
    private async resolveTrackURL(trackURL: string): Promise<string> {
        if (!this.analysisBrowser || !this.page || !this.context) {
            throw new Error("URL resolver was not initialized properly");
        }

        const normalizedUrl = normalizeUrl(trackURL);

        let lastUrl = normalizedUrl;
        try {
            await this.page.goto(lastUrl, {
                waitUntil: "domcontentloaded",
                timeout: PAGE_NAVIGATION_TIMEOUT,
            });
            let currentUrl: string;
            do {
                lastUrl = this.page.url();
                await this.page.waitForTimeout(URL_CHANGE_TIMEOUT);
                currentUrl = this.page.url();
            } while (lastUrl !== currentUrl);

            return lastUrl;
        } catch (error) {
            const finalUrl = this.page.url();
            if (
                finalUrl &&
                finalUrl !== "about:blank" &&
                finalUrl !== normalizedUrl
            ) {
                return finalUrl; // Return the final url if following redirects fails due to network not getting idle
            } else {
                console.warn("Failed to follow redirects for url:", trackURL, {
                    cause: error,
                });
                return trackURL; // Return the original url as a fallback
            }
        }
    }
}
