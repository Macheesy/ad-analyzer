/**********************************************
 * Author: Matěj Pěta
 * Brief: Script that connects to mobile Chrome via CDP, navigates websites and captures advertisements either by intercepting http requests
 * or by parsing the website's DOM.
 *********************************************/

import { DeviceManager } from "./DeviceManager";
import { BrowserManager } from "./BrowserManager";
import { URLResolver } from "./URLResolver";
import {
    AdscrapeRunMetadata,
    AdvertisementMeta,
    AdvertisementMetaGroup,
} from "@bakalarka/types";
import {
    AdParser,
    PageRequest,
    AdSource,
    AdSourceSchema,
} from "./libs/adscrapeTypes";
import {
    saveData,
    readData,
    initRunMarker,
    runMarker,
    getPaths,
} from "@bakalarka/utils";
import { createParsers } from "./parsers/parserUtils";
import path from "path";
import { writeAdscrape } from "@database/main";
import { GrabbingLocal, DataFile, SupportedWebsites, Debugging } from "./libs/configurableParameters";



/**
 * Function that assigns the proper parser to its respective website
 * @param {AdParser[]} parsers An array of references to parser instances
 * @param {string} website Website, where the requests originated from
 * @param {PageRequest[]} requests An array of http page requests
 * @returns {Promise<AdvertisementMeta[]>} Promise with an array containing the adMetadata
 */
async function parseWebsiteRequests(
    parsers: AdParser[],
    website: string,
    requests: PageRequest[],
): Promise<AdvertisementMeta[]> {
    const parser = parsers.find((parser) => parser.website.includes(website));
    if (!parser) {
        console.warn("No parser found for website:", website);
        return Promise.resolve([]);
    }
    const requestsData = await parser.parseRequests(requests);
    const advertisements: AdvertisementMeta[] = requestsData.map(
        (requestData) => {
            return {
                adUrl: requestData.trackUrl,
                description: requestData.description,
            };
        },
    );
    return advertisements;
}

/**
 * Function that either starts the browser scan or pulls data from a local storage, (so far dependant on a manually set global variable)
 * @returns {Promise<{discoveredAds: AdSource[], device: string }>} Array of discovered ads and the device string, device is "" in case of local storage grab
 */
async function getAdSources(): Promise<{
    discoveredAds: AdSource[];
    device: string;
}> {
    if (GrabbingLocal) {
        const rawData = readData(
            path.join(getPaths().ADSCRAPE_DEBUG_DATA, DataFile),
        );
        const savedAds = rawData
            .map((AdSource) => {
                //Assuming this reads an array
                return AdSourceSchema.safeParse(AdSource);
            })
            .filter((result) => result.success)
            .map((result) => result.data);

        return { discoveredAds: savedAds, device: "" };
    } else {
        return await startBrowserScan();
    }
}

/**
 * Initializes the hardware (ADB), forwards the debug port for chrome, and connect playwright into the chrome instance
 * Afterwards starts scanning each website in the SupportedWebsites array
 * @returns {Promise<{discoveredAds: AdSource[]; device: string; }>} Promise of an array of discovered ads and the device string
 */
async function startBrowserScan(): Promise<{
    discoveredAds: AdSource[];
    device: string;
}> {
    const deviceManager = new DeviceManager();
    deviceManager.init(); // Connect to mobile Chrome via ADB and forward CDP port

    const browserManager = new BrowserManager();
    await browserManager.init(); // Connect Playwright to mobile Chrome and prepare a new page

    try {
        const discoveredAds: AdSource[] = [];
        for (const website of SupportedWebsites) {
            const ads = await browserManager.browseWebsite(website);
            discoveredAds.push(...ads);
        }
        return {
            discoveredAds: discoveredAds,
            device: deviceManager.getDevice(),
        };
    } finally {
        await browserManager.close();
        deviceManager.close();
    }
}

/**
 * A function, mostly for debugging, storing the intermediate structure for ad decoding/parsing
 * @param {AdSource[]} discoveredAds An array of AdSources
 * @param {string} device Device string
 */
function tempDataSave(discoveredAds: AdSource[], device: string) {
    const readableAdSources = discoveredAds.map((discoveredAd) => {
        if (discoveredAd.infoType === "request") {
            return {
                ...discoveredAd,
                responseBody: discoveredAd.responseBody
                    ? discoveredAd.responseBody.toString()
                    : null,
            };
        } else {
            return discoveredAd;
        }
    });
    const filename =
        device +
        "_pageRequestsAndAds_" +
        runMarker.runId?.date.day +
        "_" +
        runMarker.runId?.date.time +
        "-" +
        runMarker.runId?.key +
        ".json";
    saveData(
        readableAdSources,
        path.join(getPaths().ADSCRAPE_DEBUG_DATA, filename),
    );
}

/**
 * Initiates the parsers and runs them for each of the supported websites that utilize network inspection, instead of DOM parsing
 * @param {PageRequest[]} requests An array of all page requests
 * @returns {Promise<AdvertisementMetaGroup[]>} An object that holds the name of the website and its advertisements
 */
async function getRequestAdvertisementMetaGroups(
    requests: PageRequest[],
): Promise<AdvertisementMetaGroup[]> {
    const parsers = createParsers();
    const allAdvertisementMetaGroups: AdvertisementMetaGroup[] = [];
    try {
        for (const website of SupportedWebsites) {
            const advertisements = await parseWebsiteRequests(
                parsers,
                website,
                requests,
            );
            if (advertisements && advertisements.length > 0) {
                allAdvertisementMetaGroups.push({
                    website: website,
                    advertisements: advertisements,
                });
            }
        }
        return allAdvertisementMetaGroups;
    } finally {
        //await closeParsers();
    }
}

/**
 * Main entry-point function for advertisement discovery
 * @returns {Promise<{runMetadata: AdscrapeRunMetadata, runData: AdvertisementMetaGroup[]}>} A promise of the advertisement scrape
 * metadata like device, and date and data containing the information about found websites
 */
export async function runAdscrape(): Promise<{
    runMetadata: AdscrapeRunMetadata;
    runData: AdvertisementMetaGroup[];
}> {
    try {
        // Function primarily used to name the output JSON data
        initRunMarker();
        if (
            !runMarker.runId?.date.day ||
            !runMarker.runId.date.time ||
            !runMarker.runId.key
        ) {
            throw new Error(`Could not initialize the adscrape run metadata`);
        }

        const { discoveredAds, device } = await getAdSources();

        if (!GrabbingLocal && Debugging) {
            tempDataSave(discoveredAds, device);
        }

        const requests = discoveredAds.filter(
            (ad) => ad.infoType === "request",
        );
        const trackIframeURLs = discoveredAds.filter(
            (ad) => ad.infoType === "iframe",
        );

        const trackRequestAdvertisementMetaGroups =
            await getRequestAdvertisementMetaGroups(requests);

        // --  Resolving of Tracking URLS --
        const urlResolver = new URLResolver();
        const result = await urlResolver.resolveDiscoveredAds(
            trackRequestAdvertisementMetaGroups,
            trackIframeURLs,
        );

        // Mapping of iframeData to a generic schema
        const allAdvertisementMetaGroups: AdvertisementMetaGroup[] = [
            ...result.adGroups,
            {
                website: "cnn.com",
                advertisements: result.iframeData.map((iframeURL) => {
                    return {
                        description: null,
                        adUrl: iframeURL.trackUrl,
                    };
                }),
            },
        ];

        const filename =
            device +
            "_ads_" +
            runMarker.runId?.date.day +
            "_" +
            runMarker.runId?.date.time +
            "-" +
            runMarker.runId?.key +
            ".json";
        saveData(
            allAdvertisementMetaGroups,
            path.join(getPaths().ADSCRAPE_DATA, filename),
        );
        console.log("Exiting adscrape");

        return {
            runMetadata: {
                device: device,
                scan_day: runMarker.runId?.date.day,
                scan_time: runMarker.runId?.date.time,
                key: runMarker.runId?.key,
            },
            runData: allAdvertisementMetaGroups,
        };
    } catch (error) {
        throw new Error("Failed to adscrape", { cause: error });
    }
}

/**
 * Function that allows the app to be manually executed from the terminal
 */
async function directRun(): Promise<void> {
    if (process.argv[1] == __filename) {
        const result = await runAdscrape();
        writeAdscrape(result.runMetadata, result.runData);
    }
}

void directRun();
