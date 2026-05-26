/**
 * Author: Matěj Pěta
 * Brief: One of the two approaches to advertisement discovery
 * This approach analyzes the websites DOM and parses their respective iframes for the url, used specifically for cnn.com
 */

import { AdDiscoveryApproach, AdSource } from "./libs/adscrapeTypes";
import { Page, Locator, Frame } from "playwright";
import { timedPromise } from "@bakalarka/utils";
import { navigateToPage } from "./libs/adscrapeUtils";
import { SlotStatusVisualizer } from "./logging/SlotStatusVisualizer";
import { DOM_DISCOVERY_SEARCH_EXPIRY, DOM_DISCOVERY_EVALUATE_TIMEOUT_ALL, IFRAME_MAX_LOAD_TIME, IFRAME_EVALUATE_TIMEOUT, AD_SLOT_RESOLVE_TIMEOUT } from "./libs/configurableParameters";

export class DOMDiscovery implements AdDiscoveryApproach {
    discoveredAds: AdSource[] = [];

    /**
     * Browses through a website while inspecting the DOM itself
     * Used for websites where ads are delivered through systems like Google's GP Tag,
     * thus being dynamically constructed on the server-side
     * @param {string} website The URL of the website to scan
     * @param {Page} page The current page context
     * @returns {Promise<AdSource[]>} A promise of an array of information about the website's advertisements
     */
    public async scan(website: string, page: Page): Promise<AdSource[]> {
        await navigateToPage(website, page);

        // The names of the following classes will differ for certain websites, this one is tailor-made for cnn.com
        // Extract all divs with the class ad-slot-dynamic and ad-slot-header
        const landingSlotsAll = page.locator(
            "div.ad-slot-header, div.ad-slot-dynamic",
        );
        const landingSlots = landingSlotsAll.filter({ // Only those that have children
            has: page.locator(":scope > *"),
        });
        const slotCount = await landingSlots.count();
        console.log("Found %d slots", slotCount);
        const slotVisualizer = new SlotStatusVisualizer(slotCount);

        const adWatchers: Promise<void>[] = [];

        for (let i = 0; i < slotCount; i++) {
            const div = landingSlots.nth(i);
            // Scroll to the div
            try {
                slotVisualizer.updateSlot(i, "Searching for div...");
                slotVisualizer.updateLoad(i);
                await div.scrollIntoViewIfNeeded({ timeout: DOM_DISCOVERY_SEARCH_EXPIRY });
            } catch {
                console.warn("timed-out-scroll");
                continue;
            }

            adWatchers.push(this.adSlotWatcher(div, i, slotVisualizer));
        }

        slotVisualizer.updateLoad(-1);
        await timedPromise(Promise.allSettled(adWatchers), DOM_DISCOVERY_EVALUATE_TIMEOUT_ALL);
        slotVisualizer.timeOutCheckers();
        return this.discoveredAds;
    }

    private async adSlotWatcher(
        div: Locator,
        id: number,
        slotVisualizer: SlotStatusVisualizer,
    ): Promise<void> {
        try {
            slotVisualizer.updateSlot(id, "Checking Visibility...");
            // Ads on cnn will either resolve as loaded or hide the ad div
            const result: string = await this.DOMBasedParseAdAvailable(
                div,
                AD_SLOT_RESOLVE_TIMEOUT,
            );

            if (result === "loaded") {
                slotVisualizer.updateSlot(id, "Loaded, Extracting...");

                try {
                    const iframe =
                        await this.DOMBasedParseGetIframeFromAdDiv(div);
                    const urls = await this.DOMBasedParseLinkFromIframe(iframe);

                    if (urls.adLink) {
                        this.discoveredAds.push({
                            website: "https://www.cnn.com/",
                            trackUrl: urls.adLink,
                            infoType: "iframe",
                        });
                        slotVisualizer.updateSlot(
                            id,
                            `Captured URL: ${urls.adLink.substring(0, 70)}`,
                        );
                    } else {
                        console.warn(
                            `Could not find ad link, links that were found:${urls.allLinks?.join(`\n\n`)}`,
                        );
                        slotVisualizer.updateSlot(
                            id,
                            `UNSUPPORTED TYPE OF ADVERTISEMENT `,
                        );
                    }
                } catch {
                    console.warn("Couldn't extract the advertisement");
                }
            } else if (result === "empty") {
                slotVisualizer.updateSlot(id, "Empty");
            } else {
                slotVisualizer.updateSlot(id, "Timed Out");
            }
        } catch (e) {
            throw new Error(
                "Couldn't extract the urls from the advertisements in cnn",
                { cause: e },
            );
        }
    }

    private async DOMBasedParseGetIframeFromAdDiv(
        div: Locator,
    ): Promise<Frame> {
        const adDiv = div.locator('iframe[id*="google_ads_iframe"]');


        // Convert Locator into HTMLElement
        const iframeElement = await adDiv.elementHandle({ timeout: IFRAME_MAX_LOAD_TIME }).catch(() => {
                throw new Error("iframe didn't load in time")
        });

        if (!iframeElement) {
            throw new Error("Couldn't resolve iframeElement");
        }

        const frame = await iframeElement.contentFrame();
        if (!frame) {
            throw new Error("Couldn't retrieve contentFrame from the iframe");
        }

        return frame;
    }

    /**
     * Extracts an url of a google advertisement from an iframe or any iframes in this iframe recursively
     * @param {Frame} iframe Frame with an advertisement
     * @param {number} depth depth of the recursion
     * @returns {Promise<{ adLink: string | null; allLinks: string[] | null }>} the url of the advertisement
     */
    private async DOMBasedParseLinkFromIframe(
        iframe: Frame,
        depth: number = 0,
    ): Promise<{ adLink: string | null; allLinks: string[] | null }> {
        if (depth > 5) return { adLink: null, allLinks: [] };

        // Search for the link in this frame
        // Send as evaluate (browser-side script) to access document
        const links: string[] | null = await Promise.race([
            iframe.evaluate(() => {
                const _links: string[] = [];

                // The advertisment will most likely be an anchor in the iframe
                // TRY CHEECKIGN SIZE ?
                const anchors = Array.from(document.querySelectorAll("a"));
                for (const a of anchors) {
                    if (a.href) {
                        _links.push(a.href);
                    }
                }

                // Sometimes its directly in the iframe as a src attribute
                const iframes = Array.from(document.querySelectorAll("iframe"));
                for (const iframe of iframes) {
                    if (iframe.src) {
                        _links.push(iframe.src);
                    }
                }

                const scripts = Array.from(document.querySelectorAll("script"));
                for (const script of scripts) {
                    const matches = script.innerText.match(
                        /https:\/\/[^"'`\s<>]*/,
                    );
                    if (matches) {
                        //There might be more, but it's the same Ad
                        _links.push(...matches);
                    }
                }

                return _links;
            }),
            new Promise<null>((_, reject) =>
                setTimeout(() => reject(new Error("Evaluate timed out")), IFRAME_EVALUATE_TIMEOUT),
            ),
        ]).catch(() => null);

        if (links) {
            for (const link of links) {
                if (
                    link.includes("googleadservices.com/pagead/aclk") ||
                    link.includes("g.doubleclick.net/pcs/click") ||
                    link.includes("g.doubleclick.net/aclk") ||
                    link.includes("adsrvr.org/track/clk") ||
                    link.includes("admaster.cc/ju/ic")
                ) {
                    return { adLink: link, allLinks: links };
                }
            }

            for (const childFrame of iframe.childFrames()) {
                const urls = await this.DOMBasedParseLinkFromIframe(childFrame);
                if (!urls.allLinks) {
                    continue;
                }
                links.push(...urls.allLinks);
                if (urls.adLink) {
                    return { adLink: urls.adLink, allLinks: links };
                }
            }
        }

        return { adLink: null, allLinks: links };
    }

    /**
     * Returns whether the advertisement on cnn loaded an ad, resolved as empty or didn't load in the required timeout
     * @param {Locator} element locator to the div containing the advertisement
     * @param {number} timeout timeout in ms
     * @returns {Promise<string>} State of the ad
     */
    private async DOMBasedParseAdAvailable(
        element: Locator,
        timeout: number,
    ): Promise<string> {
        try {
            const resultSelector = element.locator(
                ".adSlotLoaded, .ad-slot-empty",
            );

            await resultSelector.waitFor({ state: "attached", timeout });

            const className = await resultSelector.getAttribute("class");

            if (className?.includes("adSlotLoaded")) return "loaded";
            if (className?.includes("ad-slot-empty")) return "empty";

            return "??";
        } catch {
            return "timeout";
        }
    }
}
