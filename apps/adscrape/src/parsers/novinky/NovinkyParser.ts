/**
 * Author: Matěj Pěta
 * Brief: class that handles parsing requests from Novinky.cz into advertisements by inspecting xhr
 */

import { ungarble } from "ungarble";
import { runMarker, saveData, getPaths } from "@bakalarka/utils";
import {
    AdParser,
    PageRequest,
    NovinkyAdParser,
    RequestData,
} from "../../libs/adscrapeTypes";
import {
    xhrAdMetadata,
    xhrResponseSchema,
    NonEmptyXhrAdMetadata,
} from "./NovinkySchemas";
import { Debugging, GrabbingLocal } from "../../libs/configurableParameters";
import { getRequestsByUrl } from "../parserUtils";
import path from "path";
import { AdDataSchema } from "../msn/MSNSchemas";
import { jsonAdSchema } from "./NovinkySchemas";

export class NovinkyParser implements AdParser {
    website = "https://www.novinky.cz/";
    pageRequests: PageRequest[] = [];
    xhrAdsMetada: xhrAdMetadata[] = []; // The contents of xhr requests

    public async parseRequests(
        requests: PageRequest[],
    ): Promise<RequestData[]> {
        console.log("Parsing requests for website:", this.website);

        // Filter requests for the specific website
        this.pageRequests = requests.filter(
            (request) => request.website === this.website,
        );
        console.log(
            "Total requests captured for website:",
            this.pageRequests.length,
        );

        // Xhr in novinky.cz, contain information about every displayed ad, such as AD type, DSP, ad format and its data.
        // Data is either inline in the xhr response, or links to another request where the data is provided.
        this.collectXHRRequests();

        // Retrospective data collection.
        if (!GrabbingLocal && Debugging) {
            // Dont save already saved data
            const filename =
                "xhrResponses" +
                runMarker.runId?.date.day +
                "_" +
                runMarker.runId?.date.time +
                "-" +
                runMarker.runId?.key +
                ".json";
            saveData(
                this.xhrAdsMetada,
                path.join(getPaths().ADSCRAPE_DEBUG_DATA, filename),
            );
        }

        const requestData: RequestData[] = [];

        // Choose the right approach to obtain ad url depending on the ad type and its DSP.
        for (const ad of this.xhrAdsMetada) {
            const parser = this.novinkyParsers[ad.type];
            if (parser) {
                try {
                    if (ad.type !== "empty") {
                        const result = await parser.call(this, ad);
                        if (result) {
                            if(result.description){
                                const fixedText = ungarble(result.description); // Fix for broken sloppy-win1250 sklik encoding
                                result.description = fixedText;
                            }
                            requestData.push(result);
                        }
                    }
                } catch (e) {
                    console.warn("Couldnt parse a novinky ad:", e);
                }
            }
        }

        return requestData;
    }

    private collectXHRRequests(): void {
        try {
            const xhrRequests = getRequestsByUrl(
                "https://ssp.seznam.cz/v1/xhr",
                this.pageRequests,
                "application/json",
            );

            for (const request of xhrRequests) {
                if (!request.responseBody) {
                    continue;
                }
                try {
                    const preZodParsedData: unknown = JSON.parse(
                        request.responseBody.toString(),
                    );
                    const result =
                        xhrResponseSchema.safeParse(preZodParsedData);
                    if (!result.success) {
                        console.warn(result.error);
                        console.warn(
                            `The following response body didn't pass validation:`,
                            preZodParsedData,
                        );
                        continue;
                    }
                    result.data.ads.forEach((ad) => this.xhrAdsMetada.push(ad));
                } catch (e) {
                    console.warn(
                        "Failed to parse response body JSON of an XHR request:",
                        e,
                        request.requestUrl,
                    );
                }
            }
        } catch (error) {
            throw new Error("Couldn't parse xhr requests", { cause: error });
        }
    }

    // Function that parses the advertisements with ad type: JSON
    // The data in the xhr request, already is in the JSON format.
    private novinkyJsonParser = (
        ad: NonEmptyXhrAdMetadata,
    ): RequestData | null => {
        try {
            const jsonString: string | null =
                ad?.data.replace(/<!--.*?-->/gs, "").trim() || null; // Remove HTML comments and trim whitespace
            if (!jsonString) {
                throw new Error("No JSON data found for ad with type 'json'");
            }

            const parsedData = jsonAdSchema.parse(JSON.parse(jsonString));

            if (!parsedData.ads[0]) {
                throw new Error(
                    `Novinky json parser couldn't find an ad in the json`,
                );
            }

            let trackUrl: string;
            if (parsedData.ads[0].adUrl) {
                trackUrl = parsedData.ads[0].adUrl;
            } else if (parsedData.ads[0].clickUrl) {
                trackUrl = parsedData.ads[0].clickUrl;
            } else {
                throw new Error(`Url missing`);
            }

            return {
                adImageUrl: parsedData.ads[0].adImageUrl ?? null,
                trackUrl,
                description: parsedData.ads[0].description ?? null,
                dsp: ad.dsp ?? "Spir", // Only found one
                type: ad.type,
            };
        } catch (error) {
            console.warn(`Failed to parse json ad: ${ad.data}`, {
                cause: error,
            });
            return null;
        }
    };

    // Function that parses the advertisements with ad type: JSON-URL
    private novinkyJsonUrlParser = (
        ad: NonEmptyXhrAdMetadata,
    ): RequestData | null => {
        try {
            const adUrl = ad.data;

            // Search for request with matching endpoint
            const jsonRequest =
                getRequestsByUrl(adUrl, this.pageRequests)[0] ?? null;
            if (!jsonRequest) {
                throw new Error(
                    "Could not find a matching json request for novinky json_url parser",
                );
            }
            const jsonString = jsonRequest.responseBody?.toString();

            if (!jsonString) {
                throw new Error(`Endpoint json was empty or undefined`);
            }
            //Wrap it into a new xhrAdMetadata structure, and let the json parser parse it
            const jsonNovinkyAd: NonEmptyXhrAdMetadata = {
                dsp: ad.dsp,
                data: jsonString,
                type: "json",
            };

            return this.novinkyJsonParser(jsonNovinkyAd);
        } catch (error) {
            console.warn(`Failed to parse json_url ad: ${ad.data}`, {
                cause: error,
            });
            return null;
        }
    };

    // Function that parses the advertisements with ad type: Iframe
    private novinkyIframeParser = (ad: NonEmptyXhrAdMetadata): RequestData => {
        const adData: string = ad.data;
        let imgUrl: string | null = null;
        let advertUrl: string | null = null;

        if (ad.dsp === "ADVERT") {
            const iframeInfo = this.novinkyIframeParserAdvert(adData);
            imgUrl = iframeInfo.adImageUrl;
            advertUrl = iframeInfo.adUrl;
        } else if (
            ad.dsp === "PUBMATIC2" ||
            ad.dsp === "ADFORM" ||
            ad.dsp === "APPNEXUS"
        ) {
            const iframeInfo = this.novinkyIframeParserInternational(adData);
            imgUrl = iframeInfo.adImageUrl;
            advertUrl = iframeInfo.adUrl;
        }

        return {
            adImageUrl: imgUrl,
            trackUrl: advertUrl,
            description: null,
            dsp: ad?.dsp || null,
            type: ad?.type || null,
        };
    };

    private parseAdformTracker(adData: string): string | null {
        const bn = adData?.match(/adform.*?\?bn=(\d+)/)?.[1] || null;
        if (!bn) {
            return bn;
        } else {
            // Can use a shortcut here, as the adform track urls abide by a consistent format
            const trackUrl = "https://track.adform.net/c/?bn=" + bn;
            return trackUrl;
        }
    }

    private parseAMSTracker(adData: string): string | null {
        const amslink =
            adData?.match(
                /src\s*=\s*"(https:\/\/ams\.creativecdn\.com\/ad\/imp-delivery[^"]*)"/,
            )?.[1] || null;
        if (amslink) {
            const asmhtmlRequest = getRequestsByUrl(
                amslink,
                this.pageRequests,
            )[0];
            if (asmhtmlRequest && asmhtmlRequest.responseBody) {
                const asmhtmlResponse = asmhtmlRequest.responseBody.toString();
                const trackUrl =
                    asmhtmlResponse.match(
                        /"(https:\/\/ams\.creativecdn\.com\/ad\/clicks\/[^"]+)"/,
                    )?.[1] || null;
                return trackUrl;
            } else {
                return null;
            }
        } else {
            return null;
        }
    }

    private grabScriptLink(adData: string): string | null {
        const scriptLink =
            adData?.match(/<script.*?src=.*?"([^"]+)"/)?.[1] || null;
        return scriptLink;
    }

    // Attempt to find the tracker individually one by one
    private novinkyIframeParserInternational(adData: string): {
        adUrl: string | null;
        adImageUrl: string | null;
    } {
        let adUrl: string | null;

        adUrl = this.parseAdformTracker(adData);

        if (!adUrl) {
            adUrl = this.parseAMSTracker(adData);
        }

        if (!adUrl) {
            const creativeUrl = this.grabScriptLink(adData);
            if (creativeUrl && URL.canParse(creativeUrl)) {
                const creativeRequest = getRequestsByUrl(
                    creativeUrl,
                    this.pageRequests,
                )[0];
                if (creativeRequest && creativeRequest.responseBody) {
                    return this.novinkyIframeParserInternational(
                        creativeRequest.responseBody.toString(),
                    );
                }
            }
        }

        return { adUrl, adImageUrl: null };
    }

    private novinkyIframeParserAdvert(adData: string): {
        adUrl: string | null;
        adImageUrl: string | null;
    } {
        const adUrl = this.extractImediaDestinationUrl(adData);
        const adImageUrl = null;
        return { adUrl, adImageUrl };
    }

    /**
     * Function that either parses the destination url from the adData parameter right away, or attempts to find such url in the string
     * @param {string} adData The string that will be used to search for the destination url
     * @returns {string | null} String of the url or null
     */
    private extractImediaDestinationUrl(adData: string): string | null {
        let fullUrl: URL | null;
        if (URL.canParse(adData)) {
            fullUrl = new URL(adData);
        } else {
            const topMatch: string | null =
                adData.match(/<iframe.*?src="([^\\"]+)"/)?.[1] || null;
            if (!topMatch) {
                return null;
            }
            fullUrl = new URL(topMatch);
        }

        const params = fullUrl.searchParams;

        let destinationUrl: string | null = null;

        if (params.has("destination")) {
            destinationUrl = params.get("destination");
        } else if (params.has("clickthru")) {
            const clickthru = params.get("clickthru");

            if (clickthru) {
                const clickthruUrl = new URL(clickthru);
                const clickthruParams = clickthruUrl.searchParams;
                if (clickthruParams.has("destination")) {
                    destinationUrl = clickthruParams.get("destination");
                }
            }
        }

        if (!destinationUrl) {
            console.warn(
                "Failed to extract destination url from adData:",
                adData,
            );
        }
        return destinationUrl;
    }

    // Function that parses the advertisements with ad type: iframe-url
    private novinkyIframeUrlParser = (
        ad: NonEmptyXhrAdMetadata,
    ): RequestData | null => {
        try {
            const adUrl = ad.data;

            const iframeRequest =
                getRequestsByUrl(adUrl, this.pageRequests)[0] ?? null;
            if (!iframeRequest) {
                throw new Error(
                    "Could not find a matching json request for novinky iframe_url parser",
                );
            }
            const iframeString = iframeRequest.responseBody?.toString();
            //if(!iframeRequest.responseBody) return null;
            //const iframeString = iconv.decode(iframeRequest.responseBody, 'win1250');

            if (!iframeString) {
                throw new Error(`Endpoint json was empty or undefined`);
            }

            let reqData: RequestData | null = null;
            if (ad.dsp === "SKLIK" || ad.dsp === "ONEGAR") {
                reqData = this.novinkyIframeUrlParserSklik(iframeString);
            } else {
                throw new Error(
                    `No method specified as to how parse iframe-url for dsp: ${ad.dsp}`,
                );
            }

            if (!reqData.trackUrl) {
                throw new Error("trackUrl missing");
            }

            return {
                adImageUrl: reqData?.adImageUrl ?? null,
                trackUrl: reqData?.trackUrl || null,
                description: reqData?.description || null,
                dsp: ad?.dsp || null,
                type: ad?.type || null,
            };
        } catch (e) {
            console.warn(
                `Failed to parse an iframe-url advertisement ${(e as Error).message}`,
            );
            return null;
        }
    };

    // Helper function of IframeUrlParser
    private novinkyIframeUrlParserSklik(adInfo: string): RequestData {
        let description: string | null = null;
        const descParts: string[] = [];
        let trackUrl: string | null = null;
        let adImageUrl: string | null = null;

        if (adInfo?.match(/"AD_TYPE": "combined"/)) {
            const combDesc =
                adInfo.match(/class="combi__description">([^<]+)/)?.[1] || null;
            if (combDesc) {
                descParts.push(combDesc);
            }
            const combTitl =
                adInfo.match(/class="combi__title">([^<]+)/)?.[1] || null;
            if (combTitl) {
                descParts.push(combTitl);
            }
            description = descParts.join(" ");
        }

        if (adInfo?.match(/"AD_TYPE": "banner"/)) {
            adImageUrl =
                adInfo.match(/class="banner_image".*?src=.*?"([^"]+)"/)?.[1] ||
                null;
        }

        const hrefMatch = adInfo.match(/<a.*?href=.*?"([^"]+)"/)?.[1] || null;
        if (hrefMatch) {
            const fullUrl = new URL(hrefMatch);
            const params = fullUrl.searchParams;
            if (!params.has("adurl")) {
                console.warn(
                    "Failed to find adurl parameter in iframe link:",
                    fullUrl.href,
                );
            } else {
                trackUrl = params.get("adurl") || null;
            }
        }

        return {
            trackUrl,
            adImageUrl,
            description,
            dsp: null,
            type: null,
        };
    }

    // Function that parses the advertisements with ad type: Native
    private novinkyNativeParser = (
        ad: NonEmptyXhrAdMetadata,
    ): RequestData | null => {
        try {
            const trimmedData =
                ad.data?.replace(/<!--.*?-->/gs, "").trim() || "{}"; // Remove HTML comments and trim whitespace
            const adData = AdDataSchema.parse(JSON.parse(trimmedData));
            const trackUrl = adData?.native?.link?.url || null;
            if (!trackUrl) {
                throw new Error(
                    `Trackurl could not be found for the novinky native parser`,
                );
            }
            let adUrl = this.parseAdformTracker(trackUrl);
            if (!adUrl) {
                adUrl = this.parseAMSTracker(trackUrl);
            }

            return {
                adImageUrl: null,
                trackUrl: adUrl || null,
                description: null,
                dsp: ad?.dsp || null,
                type: ad?.type || null,
            };
        } catch (e) {
            console.warn(
                `Failed to parse a native advertisement ${(e as Error).message}`,
            );
            return null;
        }
    };

    // Function that parses the advertisements with ad type: Code
    private novinkyCodeParser = (
        ad: NonEmptyXhrAdMetadata,
    ): RequestData | null => {
        let adImageUrl: string | null = null;
        let adUrl: string | null = null;
        try {
            if (ad.dsp === "ADVERT") {
                // Has "clickthru:[]" and "creative:[]" arrays which hold the links to url and images.
                const links = ad.data.match(/clickthru:\s*\[([\s\S]*?)\]/);
                const creatives = ad.data.match(/creative:\s*\[([\s\S]*?)\]/);

                const separatedLinks = links?.[1]?.split(",") ?? null;
                const separatedCreatives = creatives?.[1]?.split(",") ?? null;

                // This only takes the first link and creative.
                adUrl =
                    separatedLinks?.[0]?.trim().replace(/['"]+/g, "") || null;
                adImageUrl =
                    separatedCreatives?.[0]?.trim().replace(/['"]+/g, "") ||
                    null;
            }
            if (
                ad.dsp === "APPNEXUS" ||
                ad.dsp === "ADFORM" ||
                ad.dsp === "PUBMATIC2"
            ) {
                const link = ad.data.match(
                    /encodeURIComponent.*?<script.*?src=.*?["']([^"']+)["']/s,
                );
                const trackUrl = link?.[1] || null;
                if (!trackUrl) {
                    throw new Error(`track Url missing`);
                }
                adUrl = this.parseAdformTracker(trackUrl);
                if (!adUrl) {
                    adUrl = this.parseAMSTracker(trackUrl);
                }
            }
            return {
                adImageUrl: adImageUrl,
                trackUrl: adUrl,
                description: null,
                dsp: ad?.dsp || null,
                type: ad?.type || null,
            };
        } catch (e) {
            console.warn(
                `Could not parse the novinky code advertisement ${(e as Error).message}`,
            );
            return null;
        }
    };

    novinkyParsers: Record<string, NovinkyAdParser> = {
        json: this.novinkyJsonParser,
        json_url: this.novinkyJsonUrlParser,
        iframe: this.novinkyIframeParser,
        iframe_url: this.novinkyIframeUrlParser,
        native: this.novinkyNativeParser,
        code: this.novinkyCodeParser,
    };
}
